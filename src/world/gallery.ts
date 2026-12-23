import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { colors, hall, content, type Photo } from "../content.config";
import { makeSignTexture, makeMarbleTexture, makeHeroCardTexture } from "../core/textures";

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
  dispose(): void;
};

const GOLD = 0.07;
const GOLD_DEPTH = 0.08;
const MAT_MARGIN = 0.1;
const FRAME_BOTTOM = 1.35;

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

export function buildGallery(devFrameCount = 8): Gallery {
  const group = new THREE.Group();
  const disposables: Array<{ dispose(): void }> = [];

  const slots: Array<Photo | null> = content.photos.length
    ? content.photos.slice()
    : Array.from({ length: devFrameCount }, () => null);
  const hasCard = content.heroCard.text.length > 0;
  const bays = Math.max(2, Math.ceil((slots.length + (hasCard ? 1 : 0)) / 2));
  const length = bays * hall.bay + hall.endRun * 2;

  const wallMat = new THREE.MeshStandardMaterial({ color: colors.wallSide, roughness: 0.94, metalness: 0 });
  const endMat = new THREE.MeshStandardMaterial({ color: colors.endWallLit, roughness: 0.88, metalness: 0 });
  const shadowMat = new THREE.MeshStandardMaterial({ color: colors.endWallShadow, roughness: 0.92, metalness: 0 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: colors.ceiling, roughness: 1, metalness: 0 });
  const goldMat = new THREE.MeshStandardMaterial({ color: colors.gold, roughness: 0.34, metalness: 0.92 });
  const matMat = new THREE.MeshStandardMaterial({ color: "#EFE7DC", roughness: 0.95, metalness: 0 });
  const stripMat = new THREE.MeshBasicMaterial({ color: "#FFF4DF" });
  const marble = makeMarbleTexture(colors.floor);
  marble.repeat.set(3, Math.max(1, Math.round(length / hall.width)));
  const floorMat = new THREE.MeshStandardMaterial({ map: marble, roughness: 0.52, metalness: 0.03 });
  disposables.push(wallMat, endMat, shadowMat, ceilMat, goldMat, matMat, stripMat, marble, floorMat);

  // ---- floor and ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hall.width, length), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, length / 2);
  floor.receiveShadow = true;
  group.add(floor);
  disposables.push(floor.geometry);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(hall.width, length), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, hall.height, length / 2);
  group.add(ceiling);
  disposables.push(ceiling.geometry);

  // ---- side walls
  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(length, hall.height), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-hall.width / 2, hall.height / 2, length / 2);
  leftWall.receiveShadow = true;
  group.add(leftWall);
  disposables.push(leftWall.geometry);

  const rightWall = leftWall.clone();
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.x = hall.width / 2;
  group.add(rightWall);

  // ---- near end wall (plain, dark)
  const nearWall = new THREE.Mesh(new THREE.PlaneGeometry(hall.width, hall.height), shadowMat);
  nearWall.position.set(0, hall.height / 2, 0);
  group.add(nearWall);
  disposables.push(nearWall.geometry);

  // ---- far end wall, built around the doorway
  const dw = hall.doorwayWidth;
  const dh = hall.doorwayHeight;
  const sideW = (hall.width - dw) / 2;
  const endGeos = [
    box(sideW, hall.height, 0.3, -(dw / 2 + sideW / 2), hall.height / 2, length + 0.15),
    box(sideW, hall.height, 0.3, dw / 2 + sideW / 2, hall.height / 2, length + 0.15),
    box(dw, hall.height - dh, 0.3, 0, dh + (hall.height - dh) / 2, length + 0.15),
  ];
  const endWall = new THREE.Mesh(mergeGeometries(endGeos), endMat);
  endWall.receiveShadow = true;
  group.add(endWall);
  disposables.push(endWall.geometry);
  endGeos.forEach((g) => g.dispose());

  // ---- doorway gold frame
  const jambs = [
    box(0.11, dh + 0.06, 0.16, -(dw / 2 + 0.055), (dh + 0.06) / 2, length),
    box(0.11, dh + 0.06, 0.16, dw / 2 + 0.055, (dh + 0.06) / 2, length),
    box(dw + 0.22, 0.11, 0.16, 0, dh + 0.055, length),
  ];
  const doorway = new THREE.Mesh(mergeGeometries(jambs), goldMat);
  group.add(doorway);
  disposables.push(doorway.geometry);
  jambs.forEach((g) => g.dispose());

  // ---- sign above the doorway
  const signTex = makeSignTexture(content.doorwaySign.kicker, content.doorwaySign.title);
  disposables.push(signTex);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  disposables.push(signMat);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.68), signMat);
  sign.position.set(0, 3.42, length - 0.02);
  sign.rotation.y = Math.PI;
  group.add(sign);
  disposables.push(sign.geometry);

  // ---- columns, skirting, beams and light strips (merged per material)
  const columnGeos: THREE.BufferGeometry[] = [];
  const goldGeos: THREE.BufferGeometry[] = [];
  const stripGeos: THREE.BufferGeometry[] = [];
  const c = hall.columnSize;
  const colX = hall.width / 2 - c / 2 + 0.12;

  for (let i = 0; i <= bays; i++) {
    const z = hall.endRun + i * hall.bay;
    for (const s of [-1, 1]) {
      columnGeos.push(box(c, hall.height, c, s * colX, hall.height / 2, z));
      goldGeos.push(box(c + 0.14, 0.22, c + 0.14, s * colX, 0.11, z));
      goldGeos.push(box(c + 0.08, 0.06, c + 0.08, s * colX, hall.height - 0.03, z));
    }
  }

  // gold skirting along both side walls and the near wall
  for (const s of [-1, 1]) {
    goldGeos.push(box(0.06, hall.skirting, length, s * (hall.width / 2 - 0.03), hall.skirting / 2, length / 2));
  }
  goldGeos.push(box(hall.width, hall.skirting, 0.06, 0, hall.skirting / 2, 0.03));

  // ceiling beams with a light strip under each, plus strips along the wall tops
  for (let z = 1.35; z < length - 0.6; z += 2.7) {
    goldGeos.push(box(hall.width, 0.13, 0.26, 0, hall.height - 0.065, z));
    stripGeos.push(box(hall.width - 0.9, 0.02, 0.07, 0, hall.height - 0.15, z));
  }
  for (const s of [-1, 1]) {
    stripGeos.push(box(0.03, 0.05, length - 1.2, s * (hall.width / 2 - 0.06), hall.height - 0.26, length / 2));
  }

  const columns = new THREE.Mesh(mergeGeometries(columnGeos), endMat);
  columns.castShadow = true;
  columns.receiveShadow = true;
  group.add(columns);
  disposables.push(columns.geometry);
  columnGeos.forEach((g) => g.dispose());

  const golds = new THREE.Mesh(mergeGeometries(goldGeos), goldMat);
  group.add(golds);
  disposables.push(golds.geometry);
  goldGeos.forEach((g) => g.dispose());

  const strips = new THREE.Mesh(mergeGeometries(stripGeos), stripMat);
  group.add(strips);
  disposables.push(strips.geometry);
  stripGeos.forEach((g) => g.dispose());

  // ---- photo frames
  const frames: FrameRef[] = [];
  const photoMat = new THREE.MeshStandardMaterial({ color: "#2A1A22", roughness: 0.9, metalness: 0 });
  disposables.push(photoMat);

  slots.forEach((photo, index) => {
    const bay = Math.floor(index / 2);
    const onLeft = index % 2 === 0;
    const isHero = photo?.hero === true;
    // Hang sizes: portrait pieces are limited by height, landscape by width, so
    // a phone photo never becomes a three-metre tower.
    const aspect = photo ? photo.height / photo.width : 1.25;
    const scale = photo?.scale ?? 1;
    const width = (isHero ? 2.6 : aspect >= 1 ? Math.min(1.8, 2.15 / aspect) : 1.95) * scale;
    const height = (isHero ? 2.6 * aspect : aspect >= 1 ? 2.15 : 1.95 * aspect) * scale;
    const z = hall.endRun + bay * hall.bay + hall.bay / 2;

    const fg = new THREE.Group();
    const outerW = width + GOLD * 2;
    const outerH = height + GOLD * 2;

    const frameGeos = [
      box(outerW, GOLD, GOLD_DEPTH, 0, height / 2 + GOLD / 2, 0),
      box(outerW, GOLD, GOLD_DEPTH, 0, -height / 2 - GOLD / 2, 0),
      box(GOLD, outerH, GOLD_DEPTH, -width / 2 - GOLD / 2, 0, 0),
      box(GOLD, outerH, GOLD_DEPTH, width / 2 + GOLD / 2, 0, 0),
    ];
    const frameMesh = new THREE.Mesh(mergeGeometries(frameGeos), goldMat);
    frameMesh.castShadow = true;
    fg.add(frameMesh);
    disposables.push(frameMesh.geometry);
    frameGeos.forEach((g) => g.dispose());

    const matMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), matMat);
    matMesh.position.z = -0.01;
    fg.add(matMesh);
    disposables.push(matMesh.geometry);

    const innerW = width - MAT_MARGIN * 2;
    const innerH = height - MAT_MARGIN * 2;
    let innerMat: THREE.Material = matMat;
    if (photo) {
      const loader = new THREE.TextureLoader();
      const tex = loader.load(photo.srcSmall);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      disposables.push(tex);
      const m = new THREE.MeshBasicMaterial({ map: tex });
      disposables.push(m);
      innerMat = m;
    }
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerH), innerMat);
    inner.position.z = 0.005;
    inner.name = `photo-${index}`;
    fg.add(inner);
    disposables.push(inner.geometry);

    fg.position.set(onLeft ? -hall.width / 2 + 0.06 : hall.width / 2 - 0.06, FRAME_BOTTOM + height / 2, z);
    fg.rotation.y = onLeft ? Math.PI / 2 : -Math.PI / 2;
    group.add(fg);

    frames.push({
      id: photo?.id ?? `slot-${index}`,
      photo,
      center: new THREE.Vector3(fg.position.x, fg.position.y, fg.position.z),
      normal: new THREE.Vector3(onLeft ? 1 : -1, 0, 0),
      width: innerW,
      height: innerH,
      hit: inner,
    });
  });

  // ---- the hero card: black, Arabic type, its own frame beside the doorway
  if (hasCard) {
    const cardW = 2.6;
    const cardH = cardW * (640 / 1024);
    const cardZ = hall.endRun + (bays - 1) * hall.bay + hall.bay / 2;
    const cardGroup = new THREE.Group();
    const cg = [
      box(cardW + GOLD * 2, GOLD, GOLD_DEPTH, 0, cardH / 2 + GOLD / 2, 0),
      box(cardW + GOLD * 2, GOLD, GOLD_DEPTH, 0, -cardH / 2 - GOLD / 2, 0),
      box(GOLD, cardH + GOLD * 2, GOLD_DEPTH, -cardW / 2 - GOLD / 2, 0, 0),
      box(GOLD, cardH + GOLD * 2, GOLD_DEPTH, cardW / 2 + GOLD / 2, 0, 0),
    ];
    const cardFrame = new THREE.Mesh(mergeGeometries(cg), goldMat);
    cardGroup.add(cardFrame);
    disposables.push(cardFrame.geometry);
    cg.forEach((g) => g.dispose());

    const cardTex = makeHeroCardTexture(content.heroCard.text);
    disposables.push(cardTex);
    const cardMat = new THREE.MeshBasicMaterial({ map: cardTex });
    disposables.push(cardMat);
    const cardFace = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), cardMat);
    cardFace.position.z = 0.01;
    cardGroup.add(cardFace);
    disposables.push(cardFace.geometry);

    cardGroup.position.set(hall.width / 2 - 0.06, FRAME_BOTTOM + cardH / 2, cardZ);
    cardGroup.rotation.y = -Math.PI / 2;
    group.add(cardGroup);

    frames.push({
      id: "hero-card",
      photo: null,
      center: new THREE.Vector3(cardGroup.position.x, cardGroup.position.y, cardGroup.position.z),
      normal: new THREE.Vector3(-1, 0, 0),
      width: cardW,
      height: cardH,
      hit: cardFace,
    });
  }

  return {
    group,
    frames,
    length,
    doorway: { z: length, width: dw, height: dh },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
