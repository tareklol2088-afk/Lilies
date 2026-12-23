import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { VRMLoaderPlugin } from "@pixiv/three-vrm";
import { content } from "./content.config";
import { Actor, HALL, hangPhoto, setSignText } from "./museum/museum-animations.js";
import { Experience, LETTER_AR, openLetter } from "./museum/museum-forever.js";
import { hud } from "./ui/hud";
import { openPhoto } from "./ui/viewer";
import { flatVersion } from "./ui/flat";

const phone = matchMedia("(pointer: coarse)").matches;
const L = content.letter;
const letter = { ...LETTER_AR, eyebrow: L.kicker, title: L.title, body: [L.salutation, ...L.paragraphs], sign: L.signature, close: L.backLabel };

/* ------------------------------------------------------------------ loading */
const MODELS = { hall: "museum-hall.glb", room: "forever-room.glb", him: "him.vrm", her: "her.vrm" } as const;
type Key = keyof typeof MODELS;
const WEIGHT: Record<Key, number> = { hall: 1.5, room: 1.2, him: 3.8, her: 4.7 };
const got: Partial<Record<Key, number>> = {};

async function download(key: Key): Promise<ArrayBuffer> {
  const res = await fetch(`./models/${MODELS[key]}`);
  if (!res.ok) throw new Error(`${MODELS[key]}: ${res.status}`);
  const total = Number(res.headers.get("content-length")) || WEIGHT[key] * 1e6;
  const show = (k: number) => {
    got[key] = Math.min(1, k);
    const all = Object.values(WEIGHT).reduce((a, b) => a + b, 0);
    hud.progress((0.92 * (Object.keys(WEIGHT) as Key[]).reduce((s, n) => s + (got[n] ?? 0) * WEIGHT[n], 0)) / all);
  };
  if (!res.body) return res.arrayBuffer();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
    show(size / total);
  }
  show(1);
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out.buffer;
}

function placeholder(i: number, w: number, h: number): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 360;
  c.height = Math.round((360 * h) / w);
  const x = c.getContext("2d")!;
  x.fillStyle = "#c9b0ab";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.font = "bold 90px Georgia";
  x.fillText(String(i), c.width / 2, c.height / 2 + 30);
  return new THREE.CanvasTexture(c);
}

/* ------------------------------------------------------------------ the museum */
async function build(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0b070a");
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 70);

  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const parse = async (key: Key) => loader.parseAsync(await download(key), "");
  const [hallG, roomG, himG, herG] = await Promise.all([parse("hall"), parse("room"), parse("him"), parse("her")]);
  const hall = hallG.scene;
  const room = roomG.scene;
  scene.add(hall, room);
  for (const part of [hall, room])
    part.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.receiveShadow = true;
      const map = (m.material as THREE.MeshStandardMaterial).map;
      if (map) map.anisotropy = phone ? 4 : 8;
    });

  // the shiny floor: a mirror just under the model's own floor
  const mirror = new Reflector(new THREE.PlaneGeometry(HALL.width, HALL.length), {
    textureWidth: phone ? 384 : 1024,
    textureHeight: phone ? 512 : 1024,
    color: 0x8a8a8a,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, -0.004, HALL.length / 2);
  scene.add(mirror);
  const floor = (hall.getObjectByName("floor") as THREE.Mesh).material as THREE.MeshStandardMaterial;
  floor.transparent = true;
  floor.opacity = 0.8;

  // his twelve photos; a missing file leaves a bare wall, never a crash
  const textures = new THREE.TextureLoader();
  await Promise.all(
    content.photos.slice(0, 12).map(async (p, i) => {
      try {
        const t = await textures.loadAsync(phone ? p.srcSmall : p.src);
        t.anisotropy = phone ? 4 : 8;
        hangPhoto(hall, i + 1, t);
      } catch {
        if (import.meta.env.DEV) hangPhoto(hall, i + 1, placeholder(i + 1, p.width, p.height));
        else console.warn(`photo missing: ${p.srcSmall}`);
      }
    }),
  );
  await Promise.all(["40px Amiri", "bold 40px Cairo"].map((f) => document.fonts.load(f, "ليكي")));
  setSignText(hall, content.doorwaySign.title, content.doorwaySign.kicker, { font: "Amiri, Georgia, serif" });
  hud.progress(0.96);

  const him = new Actor(himG.userData.vrm, { height: content.heights.him });
  const her = new Actor(herG.userData.vrm, { height: content.heights.her });

  const locked = { photo: false };
  let hintTimer = 0;
  const hint = (text: string) => {
    clearTimeout(hintTimer);
    hud.hint(text);
    if (text) hintTimer = window.setTimeout(() => hud.hint(""), 9000);
  };
  const visit = new Experience({
    scene, camera, hall, room, him, her, letter,
    lead: content.lead,
    text: content.question,
    lines: content.gift,
    lights: { shadows: !phone, spots: phone ? 2 : 4 },
    onSubtitle: (t: string | null) => hud.subtitle(t),
    onStage: (s: string) => {
      hint(s === "together" ? content.hints.together : s === "free" ? content.hints.free : "");
      document.body.classList.toggle("walking", ["solo", "together", "free"].includes(s));
    },
  });

  /* ---- size and quality */
  let ratio = Math.min(devicePixelRatio, phone ? 1.6 : 2);
  const resize = () => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 0.9 ? 52 : 45;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize);
  resize();

  /* ---- tap, joystick, keys */
  const view = renderer.domElement;
  let down: { x: number; y: number; id: number } | null = null;
  view.addEventListener("pointerdown", (e) => (down = { x: e.clientX, y: e.clientY, id: e.pointerId }));
  view.addEventListener("pointerup", (e) => {
    if (!down || down.id !== e.pointerId || locked.photo) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 14) return;
    const near = visit.nearPhoto as number;
    const hit = visit.tap(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2));
    if (!hit) return;
    hint("");
    // a second tap on the photo they already stand at opens it full screen
    if (typeof hit === "number" && visit.stage !== "solo") seen = hit;
    if (typeof hit === "number" && hit === near && visit.stage !== "solo") {
      visit.couple.goal = null;
      locked.photo = true;
      hud.caption("", "");
      openPhoto(content.photos[hit - 1], () => (locked.photo = false));
    }
  });
  const keys = new Set<string>();
  addEventListener("keydown", (e) => keys.add(e.code));
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());
  const stick = document.getElementById("stick")!;
  const nub = stick.firstElementChild as HTMLElement;
  let joy = { x: 0, y: 0, id: -1 };
  const move = (e: PointerEvent) => {
    const b = stick.getBoundingClientRect();
    const r = b.width / 2;
    let x = (e.clientX - b.left - r) / r;
    let y = (e.clientY - b.top - r) / r;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    joy = { x, y, id: e.pointerId };
    nub.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
  };
  stick.addEventListener("pointerdown", (e) => { stick.setPointerCapture(e.pointerId); move(e); hint(""); });
  stick.addEventListener("pointermove", (e) => e.pointerId === joy.id && move(e));
  const release = () => { joy = { x: 0, y: 0, id: -1 }; nub.style.transform = ""; };
  stick.addEventListener("pointerup", release);
  stick.addEventListener("pointercancel", release);
  const axis = (a: string[], b: string[]) => Number(a.some((k) => keys.has(k))) - Number(b.some((k) => keys.has(k)));
  const input = () => {
    const forward = axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]) - joy.y;
    const turn = axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]) + joy.x;
    return Math.abs(forward) + Math.abs(turn) > 0.12 ? { forward, turn } : null;
  };

  /* ---- one-button tour: photo by photo, then the door */
  const nextButton = document.getElementById("next") as HTMLButtonElement;
  let seen = 0;
  const label = () => {
    nextButton.classList.toggle("on", visit.stage === "together" && visit.focus.z < HALL.length - 3 && !locked.photo);
    const text = seen >= content.photos.length ? content.hints.door : content.hints.next;
    if (nextButton.textContent !== text) nextButton.textContent = text;
  };
  nextButton.addEventListener("click", () => {
    hint("");
    if (seen >= content.photos.length) return visit.goTo(0);
    visit.goTo(++seen);
  });

  /* ---- frame */
  let shown = -1;
  const step = (dt: number) => {
    visit.update(dt, locked.photo ? null : input());
    mirror.visible = visit.focus.z < HALL.length - 0.5;
    const n = visit.stage === "together" || visit.stage === "free" ? (visit.nearPhoto as number) : 0;
    label();
    if (n !== shown && !locked.photo) {
      shown = n;
      const p = n ? content.photos[n - 1] : null;
      hud.caption(p?.title ?? "", p?.caption ?? "");
    }
  };
  for (let i = 0; i < 20; i++) step(1 / 30);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  let last = 0, time = 0, count = 0;
  const loop = (t: number) => {
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    step(dt);
    renderer.render(scene, camera);
    time += dt;
    if (++count === 60) {
      if (count / time < 27 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); resize(); }
      time = count = 0;
    }
  };
  const run = (on: boolean) => { last = 0; renderer.setAnimationLoop(on ? loop : null); };
  view.addEventListener("webglcontextlost", (e) => { e.preventDefault(); run(false); });
  view.addEventListener("webglcontextrestored", () => run(true));

  if (import.meta.env.DEV) Object.assign(window, { __visit: visit, __step: step, __cam: camera, __THREE: THREE, __draw: () => renderer.render(scene, camera), __run: run });
  return { start: () => { run(true); document.body.classList.add("walking"); hint(content.hints.solo); }, run };
}

/* ------------------------------------------------------------------ music */
function music(): () => void {
  const src: string = content.music.src;
  if (!src) return () => {};
  const a = new Audio(src);
  a.loop = true;
  a.volume = 0;
  const b = document.getElementById("mute")!;
  b.hidden = false;
  const label = () => { b.textContent = a.paused ? "🔇" : "🔊"; b.setAttribute("aria-label", a.paused ? "شغّلي الصوت" : "اقفلي الصوت"); };
  b.onclick = () => { if (a.paused) void a.play(); else a.pause(); setTimeout(label, 60); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) a.pause(); else if (b.dataset.on) void a.play(); });
  return () => {
    b.dataset.on = "1";
    void a.play().then(() => {
      label();
      const up = setInterval(() => { a.volume = Math.min(content.music.volume, a.volume + 0.02); if (a.volume >= content.music.volume) clearInterval(up); }, 80);
    }).catch(label);
  };
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  const play = music();
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    /* no WebGL: the flat page below */
  }
  if (!renderer) {
    hud.loadingDone();
    play();
    document.body.classList.add("scrolls");
    flatVersion(content, () => openLetter(letter));
    return;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !phone;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById("app")!.append(renderer.domElement);

  const museum = build(renderer);
  museum.catch(() => {});
  const m = await museum;
  hud.progress(1);
  hud.loadingDone();
  play();
  m.start();
}

boot().catch((err) => {
  console.error(err);
  hud.fail("التحميل وقف. اقفلي الصفحة وافتحيها تاني.");
});
