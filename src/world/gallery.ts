import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { content, type Photo } from "../content.config";
import { makeHeroCardTexture } from "../core/textures";
import { GalleryLights, HALL, hangPhoto, setDoor, setSignText } from "../vendor/museum-animations.js";

export type FrameRef = {
  id: string;
  photo: Photo | null;
  center: THREE.Vector3;
  normal: THREE.Vector3;
  width: number;
  height: number;
  /** The plane the player can tap to open the photo full screen. */
  hit: THREE.Mesh;
};

export type Gallery = {
  group: THREE.Group;
  frames: FrameRef[];
  length: number;
  doorway: { z: number; width: number; height: number };
  lights: GalleryLights;
  ready: Promise<void>;
  /** 0 = shut, 1 = open. */
  door(k: number): void;
  dispose(): void;
};

/**
 * The hall is the model supplied as `public/models/museum-hall.glb`: metres,
 * Y up, origin on the floor at the centre of the near wall, hall running +Z.
 * Nothing here re-dimensions it; the twelve photos hang on its own frame_XX
 * nodes and its light_XX nodes drive the gallery lighting.
 */
export function buildGallery(scene: THREE.Scene): Gallery {
  const group = new THREE.Group();
  const frames: FrameRef[] = [];
  const disposables: Array<{ dispose(): void }> = [];
  const length = HALL.length as number;
  // created once the model is in the scene, because it reads the hall's light_XX nodes
  const state: { lights: GalleryLights | null } = { lights: null };
  let hallRef: THREE.Object3D | null = null;

  const ready = (async () => {
    const gltf = await new GLTFLoader().loadAsync("./models/museum-hall.glb");
    const hall = gltf.scene;
    hall.name = "museum_hall";
    group.add(hall);
    hallRef = hall;
    state.lights = new GalleryLights(scene, hall);

    // ---- floor: the hall's own floor stays, a mirror sits just under it
    const floor = hall.getObjectByName("floor") as THREE.Mesh | null;
    if (floor) {
      const m = floor.material as THREE.MeshStandardMaterial;
      m.transparent = true;
      m.opacity = 0.8;
      m.needsUpdate = true;
    }
    const mirror = new Reflector(new THREE.PlaneGeometry(HALL.width, length), {
      textureWidth: 1024,
      textureHeight: 1024,
      color: new THREE.Color("#8a8a8a"),
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.set(0, -0.004, length / 2);
    mirror.name = "floor_mirror";
    group.add(mirror);
    disposables.push(mirror.geometry, mirror.material as unknown as THREE.Material);

    // ---- the sign over the door
    setSignText(hall, content.doorwaySign.title || content.title, content.doorwaySign.kicker || "");
    setDoor(hall, 0);

    // ---- the twelve photographs
    const loader = new THREE.TextureLoader();
    const slots = content.photos.slice(0, 12);
    await Promise.all(
      slots.map(
        (photo, i) =>
          new Promise<void>((resolve) => {
            loader.load(
              photo.srcSmall,
              (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.anisotropy = 8;
                disposables.push(tex);
                const g = hangPhoto(hall, i + 1, tex);
                const face = g.getObjectByName("photo") as THREE.Mesh;
                const node = hall.getObjectByName("frame_" + String(i + 1).padStart(2, "0"))!;
                const center = node.getWorldPosition(new THREE.Vector3());
                center.y += g.userData.height / 2;
                const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(node.getWorldQuaternion(new THREE.Quaternion()));
                frames.push({
                  id: photo.id,
                  photo,
                  center,
                  normal,
                  width: g.userData.width,
                  height: g.userData.height,
                  hit: face,
                });
                resolve();
              },
              undefined,
              () => resolve(), // a missing photo leaves an empty frame, never a crash
            );
          }),
      ),
    );

    // ---- the countdown card: a wide screen over the doorway, the first thing
    // a visitor faces on walking in. Sized to the far wall, clear of his door
    // frame (top 2.95 m) and his sign board (top 3.67 m).
    if (content.heroCard.text.length > 0) {
      const cardW = 9.6;
      const cardH = 1.05;
      const cardY = 4.32;
      const cardZ = length - 0.06;
      const card = new THREE.Group();
      card.position.set(0, cardY, cardZ);
      card.rotation.y = Math.PI;

      const tex = makeHeroCardTexture(content.heroCard.text, 2048, Math.round((2048 * cardH) / cardW), content.heroCard.dateText);
      const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), mat);
      face.position.z = 0.02;
      card.add(face);

      const goldMat = new THREE.MeshStandardMaterial({ color: "#c6963f", roughness: 0.38, metalness: 0.55 });
      const bar = (w: number, h: number, x: number, y: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), goldMat);
        m.position.set(x, y, 0);
        card.add(m);
        disposables.push(m.geometry, goldMat);
      };
      bar(cardW + 0.16, 0.09, 0, cardH / 2 + 0.05);
      bar(cardW + 0.16, 0.09, 0, -cardH / 2 - 0.05);
      bar(0.09, cardH + 0.1, -cardW / 2 - 0.05, 0);
      bar(0.09, cardH + 0.1, cardW / 2 + 0.05, 0);
      group.add(card);
      disposables.push(tex, mat, face.geometry);

      frames.push({
        id: "hero-card",
        photo: null,
        center: new THREE.Vector3(0, cardY, cardZ),
        normal: new THREE.Vector3(0, 0, -1),
        width: cardW,
        height: cardH,
        hit: face,
      });
    }
  })();

  return {
    group,
    frames,
    length,
    doorway: { z: length, width: HALL.doorWidth, height: HALL.doorHeight },
    door(k: number) {
      if (hallRef) setDoor(hallRef, k);
    },
    get lights() {
      return state.lights as GalleryLights;
    },
    ready,
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
