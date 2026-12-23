import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { colors, content, hall } from "./content.config";
import { buildGallery, type FrameRef } from "./world/gallery";
import { buildForeverRoom } from "./world/foreverRoom";
import { Input } from "./controls/input";
import { Player, type WalkRect } from "./controls/player";
import { FollowCamera } from "./camera/follow";
import { hud, showLetter, hideLetter } from "./ui/hud";
import { Machine, requestedState, type State } from "./state";
import { createStandIn, type Figure } from "./actors/standin";
import { loadCharacter, poseIdle, updateCharacter, type Character } from "./actors/vrm";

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
renderer.toneMappingExposure = 0.66;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);
hud.setProgress(8);

/* --------------------------------------------------------------------- scene */
const scene = new THREE.Scene();
scene.background = new THREE.Color("#120A10");
scene.fog = new THREE.Fog("#150C13", 26, 62);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 160);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.12;

const gallery = buildGallery();
scene.add(gallery.group);
hud.setProgress(38);

const room = buildForeverRoom(gallery.length);
scene.add(room.group);
hud.setProgress(58);

/* -------------------------------------------------------------------- lights */
const hemi = new THREE.HemisphereLight("#FFE8CC", "#0A0708", 0.05);
scene.add(hemi);

const key = new THREE.DirectionalLight("#FFF1DC", 0.08);
key.position.set(3, 9, gallery.length * 0.35);
key.target.position.set(0, 0, gallery.length * 0.35);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -9;
key.shadow.camera.right = 9;
key.shadow.camera.top = 20;
key.shadow.camera.bottom = -20;
key.shadow.camera.far = 30;
key.shadow.bias = -0.0012;
scene.add(key, key.target);

const doorwayGlow = new THREE.PointLight("#FFC98A", 14, 11, 2);
doorwayGlow.position.set(0, 1.5, gallery.length - 0.3);
scene.add(doorwayGlow);

const hallLights: THREE.PointLight[] = [];
for (let i = 0; i < 5; i++) {
  const z = hall.endRun + (gallery.length - hall.endRun * 2) * ((i + 0.5) / 5);
  const light = new THREE.PointLight("#FFD9AE", 1.6, 9, 2);
  light.position.set(0, hall.height - 0.5, z);
  scene.add(light);
  hallLights.push(light);
}
hud.setProgress(72);

/* --------------------------------------------------------------------- world */
const walkRects: WalkRect[] = [
  { x0: -hall.width / 2 + 0.8, x1: hall.width / 2 - 0.8, z0: 0.8, z1: gallery.length - 0.7 },
  { x0: -0.85, x1: 0.85, z0: gallery.length - 0.9, z1: gallery.length + 1.2 },
  { x0: -room.bounds.halfWidth, x1: room.bounds.halfWidth, z0: room.bounds.zMin, z1: room.bounds.zMax },
];

const player = new Player();
player.teleport(0, 6.4, Math.PI);
player.setWalkable(walkRects);

const input = new Input(renderer.domElement);
const follow = new FollowCamera(camera);
const machine = new Machine();

/* -------------------------------------------------------------- dev figures */
const figures: Figure[] = [];
let avatar: Figure | null = null;
let him: Character | null = null;
let her: Character | null = null;
let cameraFrozen = false;

/** The two of them. His own VRoid characters, scaled to the same 1.74 m. */
async function loadActors(): Promise<void> {
  const [h, s] = await Promise.all([
    loadCharacter("./models/him.vrm"),
    loadCharacter("./models/her.vrm"),
  ]);
  him = h;
  her = s;
  him.setHeight(content.actors.him.height);
  her.setHeight(content.actors.her.height);
  const boxH = new THREE.Box3().setFromObject(him.root).getSize(new THREE.Vector3());
  const boxS = new THREE.Box3().setFromObject(her.root).getSize(new THREE.Vector3());
  console.log("[actors] measured", JSON.stringify({
    himRaw: +him.height.toFixed(3), herRaw: +her.height.toFixed(3),
    himNow: +boxH.y.toFixed(3), herNow: +boxS.y.toFixed(3),
    himScale: +him.vrm.scene.scale.x.toFixed(3), herScale: +her.vrm.scene.scale.x.toFixed(3),
  }));
  scene.add(him.root, her.root);
  // she waits in the hall, looking at the big picture
  her.root.position.set(1.1, 0, 29.2);
  her.root.rotation.y = -Math.PI / 2;
  him.root.position.set(player.position.x, 0, player.position.z);
  him.root.rotation.y = player.yaw;
  poseIdle(him);
  poseIdle(her);
}

const actorsReady = loadActors().catch((err) => {
  console.error("[actors] failed to load", err);
  if (import.meta.env.DEV) {
    avatar = createStandIn(content.actors.him.height, "#F7F4EF", "#141216");
    scene.add(avatar.group);
    figures.push(avatar);
  } else {
    document.body.innerHTML =
      '<div style="position:fixed;inset:0;display:grid;place-items:center;background:#1A0E16;color:#F7EDE6;font:16px Amiri,serif;text-align:center;padding:24px">المتحف لسه مش جاهز.</div>';
    throw new Error("No character model configured: refusing to run in production.");
  }
});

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
    player.teleport(0, gallery.length + 2.4, Math.PI);
    follow.snapTo(player.position, Math.PI);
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
  await fadeTo(1, ROOM_FADE_MS);
  player.teleport(0, gallery.length + 2.2, Math.PI);
  follow.snapTo(player.position, Math.PI);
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

  if (machine.is("EXPLORE_SOLO") && player.position.z > gallery.length - 0.4) {
    void enterForeverRoom();
  }

  if (avatar) {
    avatar.group.position.set(player.position.x, 0, player.position.z);
    avatar.group.rotation.y = player.yaw;
  }
  if (him) {
    him.root.position.set(player.position.x, 0, player.position.z);
    him.root.rotation.y = player.yaw;
    updateCharacter(him, dt);
  }
  if (her) updateCharacter(her, dt);
  figures.forEach((f) => {
    f.setWalk(player.speed);
    f.update(dt);
  });

  room.update(time);
  handleTaps();
  updateCaption();

  follow.setBounds({
    x0: -hall.width / 2 + 0.5,
    x1: hall.width / 2 - 0.5,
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
      key.shadow.mapSize.set(512, 512);
      key.shadow.map?.dispose();
      key.shadow.map = null as unknown as THREE.WebGLRenderTarget;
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
    player.teleport(0, gallery.length + 2.4, Math.PI);
    follow.snapTo(player.position, Math.PI);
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
  });
  w.__go = (s: string) => machine.forceDev(s as State);
  const dev = w as unknown as {
    __teleport?: (x: number, z: number) => void;
    __sim?: (seconds: number) => void;
    __look?: (yaw: number) => void;
    __photo?: () => void;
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
      if (!him || !her) return;
      cameraFrozen = true;
      him.root.position.set(-0.44, 0, 8);
      him.root.rotation.y = Math.PI;
      her.root.position.set(0.44, 0, 8);
      her.root.rotation.y = Math.PI;
      // portrait fill: only used by the dev portrait hook, never in the museum
      const key = new THREE.DirectionalLight("#FFF1DC", 2.2);
      key.position.set(-1.6, 2.6, 5.4);
      const fill = new THREE.DirectionalLight("#FFE9D2", 1.1);
      fill.position.set(1.8, 1.8, 5.2);
      scene.add(key, fill);
      camera.position.set(0, 1.42, 4.5);
      camera.lookAt(0, 1.08, 8);
      renderer.render(scene, camera);
    });
  };
  dev.__look = (yaw: number) => {
    follow.yaw = yaw;
    follow.snapTo(player.position, yaw);
  };
}

export type { State };
