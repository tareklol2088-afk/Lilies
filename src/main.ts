import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { colors, content } from "./content.config";
import { buildGallery, type FrameRef } from "./world/gallery";
import { buildForeverRoom } from "./world/foreverRoom";
import { Input } from "./controls/input";
import { Player, type WalkRect } from "./controls/player";
import { FollowCamera } from "./camera/follow";
import { hud, showLetter, hideLetter } from "./ui/hud";
import { Machine, requestedState, type State } from "./state";
import { Actor, Couple, HALL } from "./vendor/museum-animations.js";

const CAPTION_RANGE = 3.2;
const ROOM_FADE_MS = 350;
const ROOM_FADE_IN_MS = 600;

const app = document.getElementById("app")!;

/* ------------------------------------------------------------------ renderer */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);
hud.setProgress(8);

/* --------------------------------------------------------------------- scene */
const scene = new THREE.Scene();
scene.background = new THREE.Color("#120A10");
scene.fog = null;

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 160);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.12;

const gallery = buildGallery(scene);
scene.add(gallery.group);
hud.setProgress(38);

// the second room starts just behind his doorway, as his note asks
const room = buildForeverRoom(gallery.length + 0.3);
scene.add(room.group);
hud.setProgress(58);

hud.setProgress(72);

/* --------------------------------------------------------------------- world */
const walkRects: WalkRect[] = [
  { x0: -HALL.width / 2 + 0.8, x1: HALL.width / 2 - 0.8, z0: 0.8, z1: gallery.length - 0.4 },
  { x0: -0.85, x1: 0.85, z0: gallery.length - 0.9, z1: gallery.length + 1.2 },
  { x0: -room.bounds.halfWidth, x1: room.bounds.halfWidth, z0: room.bounds.zMin, z1: room.bounds.zMax },
];

const player = new Player();
player.teleport(0, 6.4, Math.PI);
player.setWalkable(walkRects);

const input = new Input(renderer.domElement);
const follow = new FollowCamera(camera);
const machine = new Machine();

/* ------------------------------------------------------------------- actors */
let him: Actor | null = null;
let her: Actor | null = null;
let couple: Couple | null = null;
let cameraFrozen = false;

/** His two VRoid characters, both exactly 1.74 m, standing level. */
const actorsReady = (async () => {
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
  const { VRMLoaderPlugin } = await import("@pixiv/three-vrm");
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const [h, s2] = await Promise.all([loader.loadAsync("./models/him.vrm"), loader.loadAsync("./models/her.vrm")]);
  him = new Actor(h.userData.vrm, { height: 1.74 });
  her = new Actor(s2.userData.vrm, { height: 1.74 });
  him.place(0, 6.4, Math.PI);
  her.place(3.4, 4.8, Math.PI / 2);
  couple = new Couple(him, her, {
    camera,
    // left empty on purpose: the gift lines are his words, supplied in the config
    lines: { offer: "", take: "", always: "" },
    onSubtitle: (t: string | null) => (t ? hud.showCaption("", t) : hud.hideCaption()),
    onDone: () => {
      cameraFrozen = false;
    },
  }).addTo(scene);
})().catch((err) => console.error("[actors] failed to load", err));

/* ------------------------------------------------------------------ overlays */
const fade = document.createElement("div");
fade.style.cssText =
  "position:fixed;inset:0;background:" + colors.fade + ";opacity:0;pointer-events:none;z-index:6;transition:none";
document.body.appendChild(fade);

function fadeTo(alpha: number, ms: number): Promise<void> {
  fade.style.transition = `opacity ${ms}ms ease`;
  fade.style.opacity = String(alpha);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* ------------------------------------------------------------------- machine */
let captionFrame: FrameRef | null = null;

machine.on((to) => {
  if (to === "EXPLORE_SOLO") {
    player.teleport(0, 6.4, Math.PI);
    follow.snapTo(player.position, Math.PI);
  }
  if (to === "FOREVER_ROOM") {
    gallery.door(1);
    player.teleport(0, gallery.length + 2.6, 0);
    follow.snapTo(player.position, 0);
  }
  if (to === "QUESTION") hud.hideCaption();
  if (to === "LETTER") {
    hud.hideCaption();
    showLetter(content.letter, () => {
      hideLetter();
      machine.go("FREE_ROAM");
    });
  }
});

hud.setProgress(88);

/* --------------------------------------------------------------- interaction */
const raycaster = new THREE.Raycaster();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const tmp = new THREE.Vector3();

function handleTaps(): void {
  const taps = input.consumeTaps();
  if (!taps.length || machine.inputLocked) return;

  for (const ndc of taps) {
    raycaster.setFromCamera(ndc, camera);

    const frames = gallery.frames.map((f) => f.hit);
    const hitFrame = raycaster.intersectObjects(frames, false)[0];
    if (hitFrame) {
      const ref = gallery.frames.find((f) => f.hit === hitFrame.object);
      if (ref) {
        tmp.copy(ref.center).addScaledVector(ref.normal, 2.2);
        tmp.y = 0;
        player.walkTo(tmp);
        continue;
      }
    }

    const hitFloor = raycaster.ray.intersectPlane(floorPlane, new THREE.Vector3());
    if (hitFloor) player.walkTo(hitFloor);
  }
}

function updateCaption(): void {
  if (machine.inputLocked) return;

  let best: FrameRef | null = null;
  let bestScore = -Infinity;
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);

  for (const frame of gallery.frames) {
    // distance is the character's, facing is the camera's, as the brief describes
    const dist = frame.center.distanceTo(new THREE.Vector3(player.position.x, frame.center.y, player.position.z));
    const toFrame = frame.center.clone().sub(camera.position);
    if (dist > CAPTION_RANGE) continue;
    const facing = toFrame.normalize().dot(camDir);
    if (facing < 0.55) continue;
    const score = facing - dist * 0.05;
    if (score > bestScore) {
      bestScore = score;
      best = frame;
    }
  }

  if (best && best.photo && best.photo.caption.trim().length > 0) {
    if (captionFrame !== best) {
      captionFrame = best;
      hud.showCaption(best.photo.title, best.photo.caption);
    }
  } else if (captionFrame) {
    captionFrame = null;
    hud.hideCaption();
  }
}

/* ---------------------------------------------------------------- room change */
async function enterForeverRoom(): Promise<void> {
  machine.go("ROOM_TRANSITION");
  gallery.door(1);
  await fadeTo(1, ROOM_FADE_MS);
  player.teleport(0, gallery.length + 2.6, 0);
  follow.snapTo(player.position, 0);
  machine.go("FOREVER_ROOM");
  await fadeTo(0, ROOM_FADE_IN_MS);
}

/* --------------------------------------------------------------------- frame */
const clock = new THREE.Clock();
let running = true;
let frames = 0;
let fpsWindow = 0;
let loweredQuality = false;

function tick(dt: number): void {
  const time = clock.elapsedTime;

  input.update();
  const look = input.consumeLook();
  if (!machine.inputLocked) {
    follow.look(look.x, look.y);
    player.update(dt, input.move, follow.yaw);
  }

  if (machine.is("EXPLORE_SOLO") && player.position.z > gallery.length - 0.6) {
    void enterForeverRoom();
  }

  if (him && her && couple) {
    if (couple.mode === "solo" && !cameraFrozen) him.place(player.position.x, player.position.z, player.yaw);
    couple.update(dt, null);
    const focus = couple.mode === "together" ? couple.pos : him.object.position;
    const heading = couple.mode === "together" ? couple.heading : him.yaw;
    if (gallery.lights) gallery.lights.update(dt, focus, heading, camera);
  }

  room.update(time);
  handleTaps();
  updateCaption();

  follow.setBounds({
    x0: -HALL.width / 2 + 0.5,
    x1: HALL.width / 2 - 0.5,
    z0: 0.5,
    z1: gallery.length + 15,
  });
  if (!cameraFrozen) follow.update(dt, player.position);
}

function frame(): void {
  if (!running) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  tick(dt);
  renderer.render(scene, camera);

  frames++;
  fpsWindow += dt;
  if (fpsWindow > 2) {
    const fps = frames / fpsWindow;
    if (!loweredQuality && fps < 40) {
      loweredQuality = true;
      renderer.setPixelRatio(1);
    }
    frames = 0;
    fpsWindow = 0;
  }

  requestAnimationFrame(frame);
}

/* ---------------------------------------------------------------------- boot */
function onResize(): void {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", onResize);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    running = false;
  } else if (!running) {
    running = true;
    clock.getDelta();
    requestAnimationFrame(frame);
  }
});

renderer.domElement.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  running = false;
});
renderer.domElement.addEventListener("webglcontextrestored", () => {
  running = true;
  clock.getDelta();
  requestAnimationFrame(frame);
});

function start(): void {
  hud.setProgress(100);
  machine.go("START");
  hud.hideLoading();
  const reveal = () => {
    hud.showStart(() => {
    hud.hideStart();
    machine.go("EXPLORE_SOLO");
      if (input.isTouch && innerHeight > innerWidth) hud.showRotateHint();
      requestAnimationFrame(frame);
    });
  };

  if (content.password) {
    void hud.showGate(content.password, content.passwordLabel, content.passwordError).then(reveal);
  } else {
    reveal();
  }
}

const forced = requestedState();
if (forced) {
  // development shortcut, never present in a production build
  hud.hideLoading();
  machine.forceDev(forced);
  if (forced === "FOREVER_ROOM" || forced === "QUESTION" || forced === "LETTER") {
    gallery.door(1);
    player.teleport(0, gallery.length + 2.6, 0);
    follow.snapTo(player.position, 0);
  }
  requestAnimationFrame(frame);
} else {
  requestAnimationFrame(() => setTimeout(start, 30));
}

if (import.meta.env.DEV) {
  // development-only inspection hooks, absent from a production build
  const w = window as unknown as { __debug?: () => unknown; __go?: (s: string) => void };
  w.__debug = () => ({
    state: machine.state,
    x: +player.position.x.toFixed(2),
    z: +player.position.z.toFixed(2),
    speed: +player.speed.toFixed(2),
    cam: camera.position.toArray().map((n) => +n.toFixed(2)),
    frames: gallery.frames.length,
    photos: gallery.frames.filter((f) => f.photo).length,
  });
  w.__go = (s: string) => machine.forceDev(s as State);
  const dev = w as unknown as {
    __teleport?: (x: number, z: number) => void;
    __sim?: (seconds: number) => void;
    __look?: (yaw: number) => void;
    __photo?: () => void;
    __hall?: () => void;
    __gift?: () => void;
    __close?: () => void;
    __question?: (step?: number) => void;
    __letter?: () => void;
  };
  dev.__teleport = (x: number, z: number) => {
    player.teleport(x, z, player.yaw);
    follow.snapTo(player.position, follow.yaw);
  };
  dev.__sim = (seconds: number) => {
    const step = 1 / 60;
    for (let t = 0; t < seconds; t += step) tick(step);
    renderer.render(scene, camera);
  };
  dev.__photo = () => {
    void actorsReady.then(() => {
      if (!him || !her || !couple) return;
      cameraFrozen = true;
      him.place(-0.42, 8, Math.PI);
      her.place(0.42, 8, Math.PI);
      const key = new THREE.DirectionalLight("#FFF1DC", 2.0);
      key.position.set(-1.6, 2.6, 5.4);
      const fill = new THREE.DirectionalLight("#FFE9D2", 1.0);
      fill.position.set(1.8, 1.8, 5.2);
      scene.add(key, fill);
      camera.position.set(0, 1.42, 4.6);
      camera.lookAt(0, 1.08, 8);
      couple.update(1 / 60, null);
      renderer.render(scene, camera);
    });
  };
  dev.__hall = () => {
    cameraFrozen = true;
    if (him) him.place(-2.7, 9.5, Math.PI);
    if (her) her.place(2.9, 12.5, Math.PI * 0.75);
    camera.position.set(0, 1.62, 0.9);
    camera.lookAt(0, 1.55, 16);
    renderer.render(scene, camera);
  };
  dev.__close = () => {
    cameraFrozen = true;
    if (him) him.place(-0.34, 8, Math.PI);
    if (her) her.place(0.34, 8, Math.PI);
    camera.position.set(0, 1.58, 6.7);
    camera.lookAt(0, 1.52, 8);
    renderer.render(scene, camera);
  };
  dev.__question = (step = 0) => {
    machine.forceDev("QUESTION" as State);
    cameraFrozen = true;
    gallery.door(1);
    room.setQuestion(step);
    player.teleport(0, gallery.length + 8, 0);
    follow.snapTo(player.position, 0);
    camera.position.set(0, 2.3, gallery.length + 6.4);
    camera.lookAt(0, 2.3, gallery.length + 15.9);
    if (him) him.place(1.1, gallery.length + 3.6, Math.PI);
    if (her) her.place(-1.1, gallery.length + 3.6, Math.PI);
    renderer.render(scene, camera);
  };
  dev.__letter = () => {
    machine.forceDev("LETTER" as State);
    showLetter(content.letter, () => {
      hideLetter();
      machine.go("FREE_ROAM");
    });
    renderer.render(scene, camera);
  };
  dev.__gift = () => {
    void actorsReady.then(() => {
      if (!couple || !him) return;
      cameraFrozen = true;
      him.place(0, 6.2, Math.PI);
      couple.playGift();
    });
  };
  dev.__look = (yaw: number) => {
    follow.yaw = yaw;
    follow.snapTo(player.position, yaw);
  };
}

export type { State };
