import * as THREE from "three";
import { colors, content } from "../content.config";
import { makeSignTexture } from "../core/textures";

export type ForeverRoom = {
  group: THREE.Group;
  /** Where the question screen sits, in world space. */
  screen: { center: THREE.Vector3; width: number; height: number; mesh: THREE.Mesh };
  /** Paints one question step, with its two buttons, onto the screen. */
  setQuestion(index: number): void;
  /** The envelope the player can tap after YES. */
  envelope: THREE.Mesh;
  bounds: { x: number; zMin: number; zMax: number; halfWidth: number };
  update(time: number): void;
  dispose(): void;
};

const ROOM_W = 10;
const ROOM_H = 4.6;
const ROOM_L = 16;

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,214,150,0.95)");
  g.addColorStop(0.4, "rgba(255,170,90,0.35)");
  g.addColorStop(1, "rgba(255,150,70,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildForeverRoom(z0: number): ForeverRoom {
  const group = new THREE.Group();
  group.position.z = z0;
  const disposables: Array<{ dispose(): void }> = [];

  const wallMat = new THREE.MeshStandardMaterial({ color: colors.endWallDeep, roughness: 0.9, metalness: 0 });
  const darkMat = new THREE.MeshStandardMaterial({ color: colors.endWallShadow, roughness: 0.95, metalness: 0 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: colors.ceiling, roughness: 1, metalness: 0 });
  const goldMat = new THREE.MeshStandardMaterial({ color: colors.gold, roughness: 0.32, metalness: 0.94 });
  const carpetMat = new THREE.MeshStandardMaterial({ color: colors.carpet, roughness: 0.98, metalness: 0 });
  const floorMat = new THREE.MeshStandardMaterial({ color: colors.room2Floor, roughness: 0.85, metalness: 0 });
  const creamMat = new THREE.MeshStandardMaterial({ color: "#F6EBDD", roughness: 0.75, metalness: 0 });
  const woodMat = new THREE.MeshStandardMaterial({ color: "#8A6524", roughness: 0.5, metalness: 0.35 });
  disposables.push(wallMat, darkMat, ceilMat, goldMat, carpetMat, floorMat, creamMat, woodMat);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_L), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, ROOM_L / 2);
  floor.receiveShadow = true;
  group.add(floor);
  disposables.push(floor.geometry);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_L), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, ROOM_H, ROOM_L / 2);
  group.add(ceiling);
  disposables.push(ceiling.geometry);

  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_L, ROOM_H), wallMat);
    wall.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    wall.position.set((s * ROOM_W) / 2, ROOM_H / 2, ROOM_L / 2);
    wall.receiveShadow = true;
    group.add(wall);
    disposables.push(wall.geometry);
  }

  // entrance wall, with the same doorway the hall opens onto
  const entry = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_W, ROOM_H),
    new THREE.MeshStandardMaterial({ color: colors.endWallShadow, roughness: 0.95 }),
  );
  entry.position.set(0, ROOM_H / 2, 0.02);
  group.add(entry);
  disposables.push(entry.geometry);

  // end wall with the screen
  const end = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wallMat);
  end.position.set(0, ROOM_H / 2, ROOM_L);
  end.rotation.y = Math.PI;
  group.add(end);
  disposables.push(end.geometry);

  // ---- carpet with gold borders
  const carpetW = 3.0;
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(carpetW, ROOM_L - 1.2), carpetMat);
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.012, ROOM_L / 2 + 0.1);
  carpet.receiveShadow = true;
  group.add(carpet);
  disposables.push(carpet.geometry);

  const borderGeos: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(0.05, 0.02, ROOM_L - 1.2);
    g.translate((s * carpetW) / 2, 0.02, ROOM_L / 2 + 0.1);
    borderGeos.push(g);
  }
  borderGeos.forEach((g) => {
    group.add(new THREE.Mesh(g, goldMat));
    disposables.push(g);
  });

  // ---- petals: instanced, varied size and rotation
  const petalGeo = new THREE.CircleGeometry(0.042, 6);
  petalGeo.scale(1, 0.72, 1);
  const petalMat = new THREE.MeshStandardMaterial({
    color: "#F2A0B6",
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  disposables.push(petalGeo, petalMat);
  const petalCount = 220;
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < petalCount; i++) {
    v.set((rnd() - 0.5) * (carpetW - 0.2), 0.02 + rnd() * 0.004, 0.5 + rnd() * (ROOM_L - 1.4));
    e.set(-Math.PI / 2, 0, rnd() * Math.PI * 2);
    q.setFromEuler(e);
    const s = 0.7 + rnd() * 0.8;
    sc.set(s, s, s);
    m.compose(v, q, sc);
    petals.setMatrixAt(i, m);
  }
  petals.instanceMatrix.needsUpdate = true;
  group.add(petals);

  // ---- candles down both sides of the carpet
  const candleGeo = new THREE.CylinderGeometry(0.045, 0.05, 0.3, 10);
  const candleMat = new THREE.MeshStandardMaterial({ color: "#F4E7D2", roughness: 0.8 });
  disposables.push(candleGeo, candleMat);
  const candleSpots: THREE.Vector3[] = [];
  for (let i = 0; i < 9; i++) {
    const z = 1.2 + i * 1.55;
    for (const s of [-1, 1]) {
      candleSpots.push(new THREE.Vector3(s * (carpetW / 2 + 0.55 + rnd() * 0.15), 0, z + (rnd() - 0.5) * 0.4));
    }
  }
  const candles = new THREE.InstancedMesh(candleGeo, candleMat, candleSpots.length);
  const flameMat = new THREE.MeshBasicMaterial({ color: "#FFD79A" });
  const flames = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 8), flameMat, candleSpots.length);
  disposables.push(flameMat);

  candleSpots.forEach((p, i) => {
    const h = 0.16 + rnd() * 0.22;
    v.set(p.x, h / 2, p.z);
    q.identity();
    sc.set(1, h / 0.3, 1);
    m.compose(v, q, sc);
    candles.setMatrixAt(i, m);
    v.set(p.x, h + 0.03, p.z);
    sc.set(1, 1, 1);
    m.compose(v, q, sc);
    flames.setMatrixAt(i, m);
  });
  candles.instanceMatrix.needsUpdate = true;
  flames.instanceMatrix.needsUpdate = true;
  candles.castShadow = false;
  group.add(candles, flames);

  const glowTex = glowTexture();
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  disposables.push(glowTex, glowMat);
  const glows: THREE.Sprite[] = [];
  candleSpots.forEach((p) => {
    const s = new THREE.Sprite(glowMat);
    s.position.set(p.x, 0.3, p.z);
    s.scale.setScalar(1.1);
    group.add(s);
    glows.push(s);
  });

  // two real warm lights, no more
  const warmA = new THREE.PointLight("#FFB877", 3.6, 13, 2);
  warmA.position.set(0, 0.7, ROOM_L * 0.35);
  const warmB = new THREE.PointLight("#FFB877", 3.6, 13, 2);
  warmB.position.set(0, 0.7, ROOM_L * 0.75);
  group.add(warmA, warmB);

  // ---- the question screen
  const screenW = 4.4;
  const screenH = screenW / 2.25;
  const screenY = 2.25;
  const goldFrame = new THREE.Mesh(new THREE.PlaneGeometry(screenW + 0.3, screenH + 0.3), goldMat);
  goldFrame.position.set(0, screenY, ROOM_L - 0.02);
  goldFrame.rotation.y = Math.PI;
  group.add(goldFrame);
  disposables.push(goldFrame.geometry);

  const black = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW + 0.1, screenH + 0.1),
    new THREE.MeshStandardMaterial({ color: "#0B0709", roughness: 0.9 }),
  );
  black.position.set(0, screenY, ROOM_L - 0.04);
  black.rotation.y = Math.PI;
  group.add(black);
  disposables.push(black.geometry);

  const screenMat = new THREE.MeshBasicMaterial({ color: colors.questionScreen });
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = 1320;
  screenCanvas.height = screenCanvas.width / 2.25;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenMat.map = screenTex;
  disposables.push(screenMat);
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(screenW, screenH), screenMat);
  screenMesh.position.set(0, screenY, ROOM_L - 0.06);
  screenMesh.rotation.y = Math.PI;
  group.add(screenMesh);
  disposables.push(screenMesh.geometry);

  // ---- table, envelope, sign on the right
  const tableX = -(ROOM_W / 2 - 1.35);
  const tableZ = ROOM_L * 0.52;
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 0.62), creamMat);
  table.position.set(tableX, 0.36, tableZ);
  table.castShadow = true;
  table.receiveShadow = true;
  group.add(table);
  disposables.push(table.geometry);

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.7), woodMat);
  top.position.set(tableX, 0.745, tableZ);
  group.add(top);
  disposables.push(top.geometry);

  const envelope = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.24), new THREE.MeshStandardMaterial({ color: "#FBF6EC", roughness: 0.85 }));
  envelope.position.set(tableX, 0.78, tableZ);
  envelope.rotation.y = -0.18;
  group.add(envelope);
  disposables.push(envelope.geometry);

  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 16), new THREE.MeshStandardMaterial({ color: "#9E1B2A", roughness: 0.45 }));
  seal.position.set(tableX, 0.79, tableZ + 0.06);
  group.add(seal);
  disposables.push(seal.geometry);

  const signTex = makeSignTexture(content.letterSign.kicker, content.letterSign.title);
  disposables.push(signTex);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  disposables.push(signMat);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.38), signMat);
  sign.position.set(-(ROOM_W / 2) + 0.06, 2.1, tableZ);
  sign.rotation.y = Math.PI / 2;
  group.add(sign);
  disposables.push(sign.geometry);

  const flameBase = flames.instanceMatrix.array.slice() as Float32Array;

  /** Paints one question step, its two buttons and the labels from the config. */
  function paintQuestion(index: number): void {
    const step = content.question.steps[Math.max(0, Math.min(index, content.question.steps.length - 1))];
    const ctx = screenCanvas.getContext("2d")!;
    const W = screenCanvas.width;
    const H = screenCanvas.height;
    ctx.fillStyle = colors.questionScreen;
    ctx.fillRect(0, 0, W, H);
    // his line, as written
    ctx.fillStyle = colors.questionText;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";
    ctx.font = `600 ${Math.round(H * 0.17)}px Cairo, "Segoe UI", sans-serif`;
    ctx.fillText(step.text, W / 2, H * 0.34);
    // the two buttons, sized from his own step ratios
    const btn = (label: string, cx: number, w: number, h: number, fill: string) => {
      const x = cx - w / 2;
      const y = H * 0.66 - h / 2;
      const r = Math.min(18, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `600 ${Math.round(Math.min(h * 0.5, H * 0.1))}px Cairo, "Segoe UI", sans-serif`;
      ctx.fillText(label, cx, H * 0.66);
    };
    const total = step.yesW + step.noW + 1.4;
    const scale = Math.min(1, 11 / total);
    btn(content.question.yesLabel, W * 0.5 - (step.noW * scale + 0.7 * scale) * 0.5 - (step.yesW * scale) * 0.5, step.yesW * scale, Math.max(H * 0.12, step.yesH * scale * 0.16), colors.yes);
    btn(content.question.noLabel, W * 0.5 + (step.yesW * scale + 0.7 * scale) * 0.5 + (step.noW * scale) * 0.5, step.noW * scale, Math.max(H * 0.12, step.noH * scale * 0.16), colors.no);
    screenTex.needsUpdate = true;
  }
  paintQuestion(0);


  return {
    group,
    screen: {
      center: new THREE.Vector3(0, screenY, z0 + ROOM_L - 0.06),
      width: screenW,
      height: screenH,
      mesh: screenMesh,
    },
    setQuestion(index: number) {
      paintQuestion(index);
    },
    envelope,
    bounds: { x: 0, zMin: z0 + 0.6, zMax: z0 + ROOM_L - 0.9, halfWidth: ROOM_W / 2 - 0.8 },
    update(time: number) {
      // gentle candle flicker
      for (let i = 0; i < candleSpots.length; i++) {
        const f = 0.85 + 0.3 * Math.sin(time * 7 + i * 1.7) * Math.sin(time * 3.1 + i);
        const base = i * 16;
        flames.instanceMatrix.array[base + 13] = flameBase[base + 13] * f;
        flames.instanceMatrix.array[base + 5] = flameBase[base + 5] * f;
      }
      flames.instanceMatrix.needsUpdate = true;
      glows.forEach((s, i) => {
        s.scale.setScalar(1.0 + 0.16 * Math.sin(time * 5 + i));
      });
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      petals.dispose();
      candles.dispose();
      flames.dispose();
    },
  };
}
