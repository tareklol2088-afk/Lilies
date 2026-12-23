/**
 * museum-animations.js: procedural animation + scene helpers for the 3D gallery.
 * Needs: three (r150+). Works on VRM instances loaded with @pixiv/three-vrm (VRM 0.x and 1.0).
 *
 *   const him = new Actor(himVrm, { height: 1.74 });
 *   const her = new Actor(herVrm, { height: 1.62 });
 *   scene.add(him.object, her.object);          // move/rotate .object only; it faces +Z
 *   every frame:  him.update(dt); her.update(dt);
 *
 * The walk cycle is driven by how far .object really moved, so any controller works and feet do not slide.
 */
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const UP = V(0, 1, 0);

/* ------------------------------------------------------------------ hall */
export const HALL = {
  width: 11, height: 5, length: 27.6, doorWidth: 1.9, doorHeight: 2.7,
  column: 0.45, columnZ: [6.6, 10.2, 13.8, 17.4, 21.0], frameZ: [4.8, 8.4, 12.0, 15.6, 19.2, 22.8], frameBottom: 1.2,
};

/** Keeps a position inside the hall and out of the columns. Mutates and returns p. */
export function collideHall(p, radius = 0.35, { doorOpen = false } = {}) {
  const hw = HALL.width / 2, c = HALL.column;
  p.x = clamp(p.x, -hw + radius, hw - radius);
  const inDoor = doorOpen && Math.abs(p.x) < HALL.doorWidth / 2 - radius * 0.6;
  p.z = clamp(p.z, radius, inDoor ? HALL.length + 1.5 : HALL.length - radius);
  for (const z of HALL.columnZ) {
    const s = Math.sign(p.x) || 1, dx = Math.abs(p.x) - (hw - c), dz = p.z - z;
    if (dx > -radius && Math.abs(dz) < c / 2 + radius) {
      const px = dx + radius, pz = c / 2 + radius - Math.abs(dz);
      if (px < pz) p.x -= s * px; else p.z += (Math.sign(dz) || 1) * pz;
    }
  }
  return p;
}

/** The candle room behind the door (forever-room.glb shares the hall's origin). */
export const ROOM = { zStart: 27.9, zEnd: 39.9, width: 9, height: 5, aisle: 1.0, stand: 32.0 };

/** Hall + doorway + candle room. In the second room people stay on the carpet, away from the candles. */
export function collideWorld(p, radius = 0.35, { doorOpen = false } = {}) {
  if (p.z <= HALL.length - radius || !doorOpen) return collideHall(p, radius, { doorOpen });
  const half = p.z < ROOM.zStart + 0.35 ? Math.max(0.12, HALL.doorWidth / 2 - radius) : ROOM.aisle; p.x = clamp(p.x, -half, half); p.z = Math.min(p.z, ROOM.zEnd - 2.2); return p;
}
/** Keeps the camera inside the building, and inside the doorway while it passes through it. */
function cameraBounds(v, open) {
  const hw = HALL.width / 2 - 0.3; v.x = clamp(v.x, -hw, hw); v.z = clamp(v.z, 0.3, open ? ROOM.zEnd - 0.4 : HALL.length - 0.3);
  if (open && v.z > HALL.length - 0.9) { const k = 1 - smooth(0.3, 0.9, Math.abs(v.z - (HALL.length + 0.15))); v.x = lerp(clamp(v.x, -ROOM.width / 2 + 0.4, ROOM.width / 2 - 0.4), clamp(v.x, -0.55, 0.55), k); }
  return v;
}

/* ------------------------------------------------------------------ actor */
const FINGERS = ['Index', 'Middle', 'Ring', 'Little'], SEG = ['Proximal', 'Intermediate', 'Distal'];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
function basisQuat(d0, n0, d1, n1, out) {            // rotation taking the (dir, axis) pair 0 onto pair 1
  const frame = (d, n) => { const z = V().crossVectors(d, n).normalize(), y = V().crossVectors(z, d).normalize(); return new THREE.Matrix4().makeBasis(d.clone().normalize(), y, z); };
  _m.copy(frame(d1, n1)).multiply(frame(d0, n0).transpose()); return out.setFromRotationMatrix(_m);
}

export class Actor {
  constructor(vrm, { height = null, seed = Math.random() * 100 } = {}) {
    this.vrm = vrm; this.seed = seed; this.t = seed;
    this.v0 = vrm.meta?.metaVersion === '0';
    this.object = new THREE.Group(); this.object.name = 'actor';
    vrm.scene.position.set(0, 0, 0); vrm.scene.rotation.set(0, this.v0 ? Math.PI : 0, 0); vrm.scene.scale.setScalar(1);
    this.object.add(vrm.scene);
    vrm.humanoid.resetNormalizedPose(); vrm.update(0); this.object.updateMatrixWorld(true);
    if (height) {
      const box = new THREE.Box3(); vrm.scene.traverse(o => { if (o.isMesh && o.geometry) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox); } });
      vrm.scene.scale.setScalar(height / (box.max.y - Math.min(0, box.min.y)));
      this.object.updateMatrixWorld(true);
    }
    vrm.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; } });
    const B = this.B = {}, get = n => (B[n] = vrm.humanoid.getNormalizedBoneNode(n));
    ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head'].forEach(get);
    for (const s of ['left', 'right']) {
      ['Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes'].forEach(p => get(s + p));
      FINGERS.forEach(f => SEG.forEach(g => get(s + f + g)));
      ['Metacarpal', 'Proximal', 'Distal', 'Intermediate'].forEach(g => get(s + 'Thumb' + g));
    }
    // long hair should hang, not follow the head like a helmet
    const sm = vrm.springBoneManager; if (sm) for (const j of sm.joints) if (/^Hx_/.test(j.bone.name)) { j.settings.stiffness = 0.30; j.settings.gravityPower = 0.45; j.settings.dragForce = 0.5; j.center = this.object; (this._hair ||= []).push(j); }
    // rest measurements in actor space (metres, facing +Z, left = +X)
    const at = n => this.object.worldToLocal(B[n].getWorldPosition(V()));
    this.rest = { hips: at('hips') };
    for (const s of ['left', 'right']) for (const p of ['UpperLeg', 'Foot', 'Toes', 'UpperArm', 'Hand', 'LowerLeg']) this.rest[s + p] = at(s + p);
    this.hipsLocal = B.hips.position.clone();
    this.k = vrm.scene.scale.x;
    this.leg = this.rest.leftUpperLeg.y - this.rest.leftFoot.y;
    this.H = this.rest.hips.y;
    // animation state
    this.phase = 0; this.speed = 0; this.vel = V(); this.turn = 0; this.walk = 0;
    this._pp = null; this._py = 0;
    this.kneel = 0; this.lean = 0; this.look = null; this._look = [0, 0];
    this.hands = { left: { w: 0, pos: V(), fingers: null, palm: null, curl: 0.25 }, right: { w: 0, pos: V(), fingers: null, palm: null, curl: 0.25 } };
    this.mood = { happy: 0, relaxed: 0 }; this._mood = { happy: 0, relaxed: 0 };
    this._blink = 1.5 + (seed % 2); this.gait = { stride: 1.0, bounce: 1, sway: 1 };
  }
  /** Teleport without triggering the walk cycle. */
  place(x, z, yaw = 0) { this.object.position.set(x, 0, z); this.object.rotation.set(0, yaw, 0); this._pp = null; return this; }
  get yaw() { return this.object.rotation.y; }
  set yaw(v) { this.object.rotation.y = v; }
  toWorld(x, y, z) { return this.object.localToWorld(V(x, y, z)); }

  // pose helper: Euler in "faces +Z, left = +X" space for every VRM version
  rot(name, x = 0, y = 0, z = 0) {
    const b = this.B[name]; if (!b) return;
    b.quaternion.setFromEuler(new THREE.Euler(x, y, z, 'YXZ')); if (this.v0) { b.quaternion.x *= -1; b.quaternion.z *= -1; }
  }
  setWorldQuat(bone, q) { bone.parent.getWorldQuaternion(_q); bone.quaternion.copy(_q.invert().multiply(q)); bone.updateWorldMatrix(false, true); }
  // analytic two-bone IK, world space
  ik(side, limb, target, pole) {
    const arm = limb === 'arm', up = this.B[side + (arm ? 'UpperArm' : 'UpperLeg')], lo = this.B[side + (arm ? 'LowerArm' : 'LowerLeg')], end = this.B[side + (arm ? 'Hand' : 'Foot')];
    up.updateWorldMatrix(true, true);
    const f = this.v0 ? -1 : 1, d0 = lo.position.clone().normalize(), n0 = V().crossVectors(d0, V(0, 0, arm ? f : -f)).normalize(), e0 = end.position.clone().normalize();
    const A = up.getWorldPosition(V()), a = lo.position.length() * this.k, b = end.position.length() * this.k, T = V().subVectors(target, A), L = clamp(T.length(), Math.abs(a - b) + 0.01, (a + b) * 0.9985);
    T.normalize(); const p = pole.clone().addScaledVector(T, -pole.dot(T)); if (p.lengthSq() < 1e-6) p.set(0, 0, 1); p.normalize();
    const ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), sa = Math.sqrt(1 - ca * ca);
    const E = A.clone().addScaledVector(T, a * ca).addScaledVector(p, a * sa), W = A.clone().addScaledVector(T, L), u = V().subVectors(E, A).normalize(), l = V().subVectors(W, E).normalize();
    let n = V().crossVectors(p, T).negate(); n = V().crossVectors(T, p).negate().normalize();   // bend axis
    this.setWorldQuat(up, basisQuat(d0, n0, u, n, new THREE.Quaternion())); this.setWorldQuat(lo, basisQuat(e0, n0, l, n, new THREE.Quaternion()));
  }
  orientHand(side, fingers, palm, w = 1) {
    const h = this.B[side + 'Hand'], s = (side === 'left' ? 1 : -1) * (this.v0 ? -1 : 1), q = basisQuat(V(s, 0, 0), V(0, -1, 0), fingers.clone().normalize(), palm.clone().addScaledVector(fingers, -palm.dot(fingers) / fingers.lengthSq()).normalize(), new THREE.Quaternion());
    h.getWorldQuaternion(_q2); this.setWorldQuat(h, _q2.clone().slerp(q, w));
  }
  curl(side, amount, thumb = amount) {
    const s = side === 'left' ? 1 : -1;
    FINGERS.forEach((f, i) => { const a = amount * (0.92 + 0.06 * i); this.rot(side + f + 'Proximal', 0, s * (i - 1.2) * 0.05 * (1 - amount), -s * a * 1.05); this.rot(side + f + 'Intermediate', 0, 0, -s * a * 1.25); this.rot(side + f + 'Distal', 0, 0, -s * a * 0.8); });
    this.rot(side + 'ThumbMetacarpal', 0, s * 0.25 * thumb, 0); this.rot(side + 'ThumbProximal', 0, s * 0.55 * thumb, 0); this.rot(side + 'ThumbDistal', 0, s * 0.40 * thumb, 0);
  }
  /** Point a hand somewhere (world space). w = weight 0..1. fingers/palm = world directions. */
  reach(side, w, pos, fingers = null, palm = null, curl = 0.25, elbow = null) { const h = this.hands[side]; h.w = w; if (pos) h.pos.copy(pos); h.fingers = fingers; h.palm = palm; h.curl = curl; h.elbow = elbow; }

  update(dt) {
    dt = Math.min(dt, 0.05); this.t += dt; const t = this.t, B = this.B, R = this.rest, o = this.object;
    // --- real motion since the last frame
    if (!this._pp) { this._pp = o.position.clone(); this._py = this.yaw; }
    const d = V().subVectors(o.position, this._pp); d.y = 0; this._pp.copy(o.position);
    const dist = d.length(), inv = dt > 1e-5 ? 1 / dt : 0, dyaw = angDiff(this._py, this.yaw); this._py = this.yaw;
    if (dist > 1.0) d.set(0, 0, 0);                                         // teleport
    const local = d.clone().multiplyScalar(inv).applyAxisAngle(UP, -this.yaw);
    this.vel.lerp(local, 1 - Math.exp(-14 * dt)); this.speed = this.vel.length(); this.turn = damp(this.turn, dyaw * inv, 12, dt);
    const spin = Math.abs(this.turn) * 0.16, moving = smooth(0.03, 0.35, this.speed + spin); this.walk = damp(this.walk, moving, 11, dt);
    const stride = (0.60 + 0.36 * clamp(this.speed, 0, 2.2)) * this.gait.stride * (this.leg / 0.85);
    if (this.speed + spin > 0.03) this.phase = (this.phase + (dist < 1 ? dist : 0) / stride + spin * dt / 0.55) % 1;
    else if (this.walk > 0.02) this.phase = (this.phase + dt * 0.8 * this.walk) % 1;
    const W = this.walk, ph = this.phase, TAU = Math.PI * 2, breathe = Math.sin(t * 1.55), shift = Math.sin(t * 0.43 + this.seed), K = this.kneel;

    // --- feet: planted during stance, swinging in an arc otherwise
    const duty = 0.62, dir = this.vel.lengthSq() > 1e-4 ? this.vel.clone().normalize() : V(0, 0, 1), amp = stride * duty * smooth(0.02, 0.4, this.speed), feet = {};
    const foot = (side, p0) => {
      const s = side === 'left' ? 1 : -1, p = (ph + p0) % 1, r = R[side + 'Foot']; let along, lift = 0, pitch = 0;
      if (p < duty) { const u = p / duty; along = lerp(0.5, -0.5, u); pitch = -0.30 * (1 - smooth(0, 0.16, u)) + 0.62 * smooth(0.62, 1, u) ** 1.4; }
      else { const u = (p - duty) / (1 - duty), e = u * u * (3 - 2 * u); along = lerp(-0.5, 0.5, e); lift = Math.sin(Math.PI * u) * (0.055 + 0.035 * Math.min(1, this.speed)) * (1 - 0.35 * u); pitch = lerp(0.62, -0.30, smooth(0.05, 0.85, u)); }
      const f = V(r.x * (1 - 0.18 * W), r.y, r.z), g = clamp(this.speed / 0.9, 0.0, 1);
      f.addScaledVector(dir, along * amp * W); f.y += lift * W; feet[side] = { p: f, pitch: pitch * W * g, planted: p < duty };
    };
    foot('left', 0); foot('right', 0.5);

    // --- kneel on the right knee, left foot forward
    const hips = V(shift * 0.010 * (1 - W), 0, 0), S = this.leg / 0.843;
    hips.y += -0.0018 * S + breathe * 0.0015 * (1 - W) + W * (-0.046 - 0.017 * Math.cos((ph - 0.055) * TAU * 2) * this.gait.bounce) * S * Math.min(1, this.speed + 0.15);
    hips.x += W * -0.020 * Math.cos(ph * TAU - 0.9) * this.gait.sway;
    if (K > 0) {
      const step = smooth(0, 0.42, K), down = smooth(0.18, 1, K), L = feet.left, Rr = feet.right;
      hips.z += 0.21 * S * down; hips.y = lerp(hips.y, -(this.rest.rightUpperLeg.y - 0.468 * S), down);
      L.p.z = lerp(L.p.z, R.leftFoot.z + 0.60 * S, step); L.p.x += 0.015 * down; L.p.y += Math.sin(Math.PI * step) * 0.07; L.pitch = lerp(L.pitch, 0, step);
      Rr.pitch = lerp(Rr.pitch, 1.30, down);
    }
    // --- torso
    const tw = W * 0.10 * Math.cos(ph * TAU) * Math.min(1, this.speed), ln = this.lean + W * 0.035 * Math.min(1.4, this.speed);
    this.rot('hips', ln * 0.35 + 0.10 * K * (1 - K) * 4 * 0.6, tw * 0.8, W * 0.022 * Math.sin(ph * TAU - 0.9) + shift * 0.012 * (1 - W));
    const hp = V(hips.x, hips.y, hips.z).divideScalar(this.k); if (this.v0) { hp.x *= -1; hp.z *= -1; } B.hips.position.copy(this.hipsLocal).add(hp);
    this.rot('spine', ln * 0.4 + 0.010 * breathe, -tw * 0.9, -shift * 0.012 * (1 - W)); this.rot('chest', ln * 0.25 + 0.012 * breathe, -tw * 0.9, 0); this.rot('upperChest', 0.006 * breathe, -tw * 0.5, 0);
    // --- head: eases towards this.look (world position)
    let yaw = 0.10 * Math.sin(t * 0.31 + this.seed) * (1 - W * 0.6), pit = 0.03 * Math.sin(t * 0.47 + this.seed * 2);
    if (this.look) { const h = o.worldToLocal(this.look.clone()).sub(V(0, R.hips.y + hips.y + 0.62 * S, hips.z)); yaw = clamp(Math.atan2(h.x, h.z), -1.15, 1.15); pit = clamp(-Math.atan2(h.y, Math.hypot(h.x, h.z)), -0.45, 0.34); }
    this._look[0] = damp(this._look[0], yaw, 5, dt); this._look[1] = damp(this._look[1], pit, 5, dt);
    this.rot('neck', this._look[1] * 0.45 - ln * 0.4, this._look[0] * 0.45, 0); this.rot('head', this._look[1] * 0.55 - ln * 0.3, this._look[0] * 0.55, 0.02 * shift);
    // --- arms at rest / swinging
    for (const side of ['left', 'right']) {
      const s = side === 'left' ? 1 : -1, sw = -s * Math.cos(ph * TAU) * 0.40 * W * Math.min(1.15, this.speed) + 0.04;
      this.rot(side + 'Shoulder', 0, 0, -s * 0.05 + s * 0.008 * breathe); this.rot(side + 'UpperArm', 0, 0, -s * (1.22 - 0.012 * breathe));
      _q.setFromEuler(new THREE.Euler(-sw, 0, 0)); if (this.v0) { _q.x *= -1; } B[side + 'UpperArm'].quaternion.premultiply(_q);
      this.rot(side + 'LowerArm', 0, -s * (0.20 + W * (0.22 + 0.22 * Math.max(0, sw))), 0); this.rot(side + 'Hand', 0, 0, -s * 0.05); this.curl(side, 0.24, 0.62);
    }
    B.hips.updateWorldMatrix(true, true);
    // --- leg IK
    const wy = o.getWorldQuaternion(new THREE.Quaternion());
    for (const side of ['left', 'right']) {
      const s = side === 'left' ? 1 : -1, f = feet[side], rf = R[side + 'Foot'], rt = R[side + 'Toes'], off = V().subVectors(rf, rt);
      const c = Math.cos(f.pitch), sn = Math.sin(f.pitch), piv = f.pitch >= 0 ? off : V(0, rf.y, 0.035), rx = V(piv.x, piv.y * c - piv.z * sn, piv.y * sn + piv.z * c).sub(piv);   // roll over the ball / heel
      const tgt = o.localToWorld(f.p.clone().add(rx)), pole = V(s * 0.10, 0, 1).applyQuaternion(wy); this.ik(side, 'leg', tgt, pole);
      const fq = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), f.pitch), base = this.v0 ? new THREE.Quaternion().setFromAxisAngle(UP, Math.PI) : new THREE.Quaternion();
      this.setWorldQuat(B[side + 'Foot'], wy.clone().multiply(fq).multiply(base)); this.rot(side + 'Toes', -Math.max(0, f.pitch) * 0.85, 0, 0);
    }
    // --- hand goals
    for (const side of ['left', 'right']) {
      const h = this.hands[side]; if (h.w <= 0.001) continue; const s = side === 'left' ? 1 : -1, bone = B[side + 'Hand'], now = bone.getWorldPosition(V()), goal = now.lerp(h.pos, h.w);
      const pole = (h.elbow ? h.elbow.clone() : V(s * 0.55, -1, -0.45)).applyQuaternion(wy); this.ik(side, 'arm', goal, pole);
      if (h.fingers && h.palm) this.orientHand(side, h.fingers, h.palm, h.w); this.curl(side, lerp(0.24, h.curl, h.w));
    }
    // --- face
    const em = this.vrm.expressionManager;
    if (em) {
      this._blink -= dt; const b = this._blink < 0 ? Math.sin(Math.PI * clamp(-this._blink / 0.16, 0, 1)) : 0; if (this._blink < -0.16) this._blink = 2 + Math.random() * 3.5;
      em.setValue('blink', b * (1 - 0.8 * this._mood.happy)); for (const m in this.mood) { this._mood[m] = damp(this._mood[m], this.mood[m], 5, dt); em.setValue(m, this._mood[m]); }
    }
    if (this._hair) { const w = V(0, -1, 0).addScaledVector(V(this.vel.x, 0, this.vel.z).applyAxisAngle(UP, this.yaw), -0.20).normalize(); for (const j of this._hair) j.settings.gravityDir.copy(w); }   // light trailing breeze
    this.vrm.update(dt);
  }
  /** World position of the palm centre. */
  palm(side) { const h = this.B[side + 'Hand'], s = (side === 'left' ? 1 : -1) * (this.v0 ? -1 : 1); return h.localToWorld(V(s * 0.075, -0.02, 0)); }
}

/* ------------------------------------------------------------------ bouquet */
/** Origin = grip point on the wrap. +Y = up through the flowers. */
export function createBouquet({ roses = 9 } = {}) {
  const g = new THREE.Group(); g.name = 'bouquet';
  const M = (c, r = 0.8, ds = false) => new THREE.MeshStandardMaterial({ color: c, roughness: r, side: ds ? THREE.DoubleSide : THREE.FrontSide });
  const red = M('#a8122a', 0.7, true), pink = M('#e58aa0', 0.7, true), green = M('#2f5a34', 0.8, true), paper = M('#f1e6d4', 0.9, true), band = M('#8c1a31', 0.5); paper.emissive.set('#5a4c3c'); paper.emissiveIntensity = 0.35;
  // one rose = 4 rings of curled petals, merged into a single shared geometry
  const P = [], I = [], NU = 6, NV = 5; let row = 0;
  for (const [n, r0, h, open, wide] of [[3, 0.0075, 0.030, 0.05, 1.25], [4, 0.0150, 0.032, 0.35, 1.05], [5, 0.0225, 0.030, 0.75, 0.86], [6, 0.0300, 0.025, 1.15, 0.74]]) {
    for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2 + row * 0.8, base = P.length / 3;
      for (let v = 0; v <= NV; v++) for (let u = 0; u <= NU; u++) { const s = u / NU * 2 - 1, t = v / NV, a = a0 + s * wide * (0.45 + 0.55 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2)), curl = open * 0.010 * Math.pow(t, 3), r = r0 * (0.30 + 0.70 * Math.sin(Math.min(1, t * 1.5) * Math.PI / 2)) + curl + 0.0016 * (1 - s * s) - 0.0008 * k / n, y = h * (t - 0.18 * t * t * open) * (1 - 0.16 * s * s * t) - 0.004 * row; P.push(Math.cos(a) * r, y - 0.012, Math.sin(a) * r); }
      for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) { const p = base + v * (NU + 1) + u; I.push(p, p + 1, p + NU + 1, p + 1, p + NU + 2, p + NU + 1); } }
    row++; }
  const petals = new THREE.BufferGeometry(); petals.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); petals.setIndex(I); petals.computeVertexNormals();
  const rose = m => new THREE.Mesh(petals, m);
  for (let i = 0; i < roses; i++) {
    const a = i * 2.39996, d = i === 0 ? 0 : 0.034 + 0.046 * Math.sqrt(i / roses), x = Math.cos(a) * d, z = Math.sin(a) * d, y = 0.278 - d * 0.36 + (i % 3) * 0.008;
    const r = rose(i % 4 === 3 ? pink : red); r.scale.setScalar(1.12); r.position.set(x, y, z); r.rotation.set(z * 5.5, i, -x * 5.5); g.add(r);
    const s0 = V(-x * 0.35, -0.170, -z * 0.35), s1 = V(x * 0.9, y - 0.015, z * 0.9), sd = V().subVectors(s1, s0), st = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, sd.length(), 5), green); st.position.copy(s0).addScaledVector(sd, 0.5); st.quaternion.setFromUnitVectors(UP, sd.normalize()); g.add(st);
    if (i) { const lf = new THREE.Mesh(new THREE.CircleGeometry(0.030, 10), green); lf.scale.set(0.45, 1, 1); { const q = 0.080 + (i % 2) * 0.012; lf.position.set(Math.cos(a) * q, 0.232, Math.sin(a) * q); } lf.lookAt(Math.cos(a) * 0.5, 0.75, Math.sin(a) * 0.5); lf.rotateZ(a); g.add(lf); }
  }
  const n = 40, pr = [[0.030, -0.13], [0.018, 0.0], [0.030, 0.05], [0.082, 0.175], [0.108, 0.235]], pos = [], idx = [];
  pr.forEach(([r, y], j) => { for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, w = 1 + (j === 4 ? 0.10 : 0.05) * Math.sin(a * 7) * (j / 4); pos.push(Math.cos(a) * r * w, y + (j === 4 ? 0.016 * Math.sin(a * 5) : 0), Math.sin(a) * r * w); } });
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i; idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setIndex(idx); wg.computeVertexNormals(); g.add(new THREE.Mesh(wg, paper));
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.022, 20), band); b.position.y = 0.0; g.add(b);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}

/* ------------------------------------------------------------------ couple */
export const GIFT_LINES = { offer: 'I got you something…', take: 'Just for you.', always: 'For you, always. ♡' };

export class Couple {
  /**
   * lead = 'her' | 'him': the one the visitor plays. The other one waits.
   * Modes: 'solo' (only the lead moves) -> playGift() -> 'together' (hand in hand).
   * onSubtitle(text|null), onDone() are optional callbacks.
   */
  constructor(him, her, { bouquet = createBouquet(), camera = null, lines = GIFT_LINES, lead = 'her', onSubtitle = () => {}, onDone = () => {} } = {}) {
    Object.assign(this, { him, her, bouquet, camera, lines, onSubtitle, onDone }); this.mode = 'solo'; this.time = 0; this.lead = lead;
    this.pos = V(); this.heading = 0; this.vel = 0; this.goal = null; this.gap = 0.285; this.hold = 0; this.owner = 0; this.show = 0;
    this.camPos = V(); this.camLook = V(); this._cam = false; this.bouquet.visible = false; this._line = undefined;
  }
  get player() { return this[this.lead]; }
  get other() { return this.lead === 'her' ? this.him : this.her; }
  addTo(scene) { scene.add(this.him.object, this.her.object, this.bouquet); return this; }
  /** Tap-to-walk target on the floor. face = {x, z} to turn towards after arriving. */
  walkTo(x, z, face = null) { this.face = face; this.goal = collideWorld(V(x, 0, z), this.mode === 'together' ? 0.65 : 0.35, { doorOpen: this.doorOpen }); }
  say(s) { if (s !== this._line) { this._line = s; this.onSubtitle(s); } }
  /** Starts the bouquet scene: the lead walks the last steps, the other one waits in place. He always gives, she always takes. */
  playGift() {
    if (this.mode === 'gift') return; this.mode = 'gift'; this.time = 0; this.goal = null; const { him, her, player: me, other } = this;
    const d = V().subVectors(me.object.position, other.object.position); d.y = 0; if (d.lengthSq() < 0.01) d.set(0, 0, -1); d.normalize();
    this.start = me.object.position.clone(); this.stand = other.object.position.clone().addScaledVector(d, 1.16); this.axis = me === him ? d.clone() : d.clone().negate();   // axis points from her to him
    this.otherYaw = other.yaw; this.camFrom = this.camera ? { p: this.camera.position.clone(), q: this.camera.quaternion.clone() } : null; this.approach = Math.max(0.5, this.start.distanceTo(this.stand) / 1.05);
  }
  skipGift() { if (this.mode === 'gift') this._finish(); }
  _finish() {
    this.mode = 'together'; this.him.kneel = 0; this.him.lean = this.her.lean = 0; this.say(null); this.owner = 1; this.show = 1; this.hold = this.hold || 0;
    this.him.look = this.her.look = null; this.him.mood.happy = this.her.mood.happy = 0; this.onDone();
  }
  /** Call once per frame. input = {forward, turn} in -1..1 (joystick / keys); omit it when you use walkTo(). */
  update(dt, input = null) {
    dt = Math.min(dt, 0.05); const { him, her } = this;
    if (this.mode === 'gift') this._gift(dt);
    else {
      const two = this.mode === 'together', me = this.player, p = two ? this.pos : me.object.position; let want = 0, h = two ? this.heading : me.yaw;
      if (input && (Math.abs(input.forward || 0) > 0.05 || Math.abs(input.turn || 0) > 0.05)) { this.goal = this.face = null; want = (input.forward || 0) * (input.forward > 0 ? 1.3 : 0.7); h -= (input.turn || 0) * 1.9 * dt; }
      else if (this.goal) { const d = V().subVectors(this.goal, p); d.y = 0; const L = d.length(); if (L < 0.08) this.goal = null; else { const e = angDiff(h, Math.atan2(d.x, d.z)); h += clamp(e, -2.6 * dt, 2.6 * dt); want = 1.25 * smooth(1.3, 0.35, Math.abs(e)) * smooth(0, 0.7, L + 0.12); } }
      else if (this.face) { const e = angDiff(h, Math.atan2(this.face.x - p.x, this.face.z - p.z)); h += clamp(e * 3 * dt, -1.5 * dt, 1.5 * dt); }
      if (two && !(him._gap < 0.5)) want = 0; this.vel = damp(this.vel, want, 6, dt); p.x += Math.sin(h) * this.vel * dt; p.z += Math.cos(h) * this.vel * dt; collideWorld(p, two ? 0.65 : 0.35, { doorOpen: this.doorOpen });
      if (two) { this.heading = h; this._pair(dt); } else me.yaw = h;
    }
    him.update(dt); her.update(dt);
  }
  _slots() { const c = Math.cos(this.heading), s = Math.sin(this.heading), side = V(c, 0, -s), g = this.gap; return [this.pos.clone().addScaledVector(side, g), this.pos.clone().addScaledVector(side, -g)]; }
  _pair(dt) {                                                   // he is on the left, she is on the right (seen from behind)
    const [a, b] = this._slots(), sd = V(Math.cos(this.heading), 0, -Math.sin(this.heading)), fw = V(Math.sin(this.heading), 0, Math.cos(this.heading)), rel = V().subVectors(this.him.object.position, this.her.object.position);
    if (rel.dot(sd) < 0.12) a.copy(this.her.object.position).addScaledVector(sd, 0.30).addScaledVector(fw, -0.68);   // walk around behind her, never through her
    for (const [who, q] of [[this.him, a], [this.her, b]]) { const e = V().subVectors(q, who.object.position); e.y = 0; const L = e.length(), max = (1.25 + this.vel) * dt; if (L > max) e.multiplyScalar(max / L); who.object.position.add(e); const near = smooth(0.5, 0.12, L), ty = lerp(0, 1, near) > 0.5 ? this.heading : Math.atan2(e.x, e.z); who.yaw += clamp(angDiff(who.yaw, ty), -3.4 * dt, 3.4 * dt); who._gap = L; }
    this.him.gait.stride = 1; this.her.gait.stride = this.him.leg / this.her.leg;             // equal step length
    if (this.vel > 0.25) { let e = this.him.phase - this.her.phase; e -= Math.round(e); this.her.phase = (this.her.phase + e * Math.min(1, 2.5 * dt) + 1) % 1; }   // in step
    this.hold = damp(this.hold, this.him._gap < 0.10 && this.her._gap < 0.10 && Math.abs(angDiff(this.him.yaw, this.her.yaw)) < 0.35 ? 1 : (this.hold > 0.5 && this.him._gap < 0.3 ? 1 : 0), 4.5, dt);
    this.show = 1; this.owner = damp(this.owner, 1, 6, dt); const w = V(0, 0, 0);
    const fwd = V(Math.sin(this.heading), 0, Math.cos(this.heading)), h = this.him.object.position.clone().lerp(this.her.object.position, 0.5); this._grip = h.addScaledVector(fwd, 0.055 + 0.035 * this.vel * Math.sin(this.him.phase * Math.PI * 2)); this._grip.y = 0.80 * (this.him.H + this.her.H) / 1.94;
    const down = V(0, -1, 0).addScaledVector(fwd, 0.22), side = V(Math.cos(this.heading), 0, -Math.sin(this.heading)), H = this.hold;
    const wr = (s, up) => this._grip.clone().addScaledVector(side, s * 0.017).addScaledVector(down.clone().normalize(), -up);
    this.him.reach('right', H, wr(1, 0.078), down, side.clone().negate(), 0.42, V(-0.35, -0.6, -1)); this.her.reach('left', H, wr(-1, 0.070), down.clone().addScaledVector(fwd, 0.16), side, 0.46, V(0.35, -0.6, -1)); this.him.reach('left', 0);
    this._flowers(); this._hold(this.her, 1, 0.02, 0);                                      // her outer hand keeps the flowers
  }
  _flowers() {
    const { him, her, bouquet: b } = this; b.visible = this.show > 0.01; if (!b.visible) return; b.scale.setScalar(Math.max(0.001, this.show * 0.88));
    const frame = (who, x, y, z, tx, tz) => { const p = who.toWorld(x, y, z), q = who.object.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tx, 0, tz))); return [p, q]; };
    const S = him.H, T = her.H; const [p0, q0] = frame(him, 0, S * 0.98 + (this._offerY || 0), 0.30 + (this._offerZ || 0), 0.28, 0);
    const c = this.carry ?? 0, [p1, q1] = frame(her, lerp(0, -0.17, c), T * lerp(1.09, 1.04, c), lerp(0.33, 0.265, c), lerp(0.10, 0.20, c), lerp(0, 0.16, c));
    b.position.lerpVectors(p0, p1, this.owner); b.quaternion.slerpQuaternions(q0, q1, this.owner);
  }
  _hold(who, w, off = 0, two = 1) {                              // hands around the wrap
    const b = this.bouquet, fwd = V(0, 0, 1).applyQuaternion(who.object.getWorldQuaternion(new THREE.Quaternion())), side = V(1, 0, 0).applyQuaternion(who.object.getWorldQuaternion(new THREE.Quaternion())), up = V(0, 1, 0).applyQuaternion(b.quaternion);
    for (const [s, k, y] of [['left', 1, 0.030], ['right', -1, -0.040]]) {
      if (k > 0 && two <= 0.001) continue; const fingers = fwd.clone().multiplyScalar(0.80).addScaledVector(side, -k * 0.62).normalize(), palm = side.clone().multiplyScalar(-k * 0.8).addScaledVector(fwd, -0.55).normalize();
      const p = b.position.clone().addScaledVector(up, (y + off) * 0.88).addScaledVector(palm, -0.036).addScaledVector(fingers, -0.068); who.reach(s, w * (k > 0 ? two : 1), p, fingers, palm, 0.62);
    }
  }
  _gift(dt) {
    const { him, her } = this, ap = this.approach; this.time += dt; const t = this.time, T = t - ap, faceHer = Math.atan2(-this.axis.x, -this.axis.z), faceHim = faceHer + Math.PI;
    // approach
    const me = this.player, other = this.other, faceOther = me === him ? faceHer : faceHim, faceMe = me === him ? faceHim : faceHer;
    const u = clamp(t / ap, 0, 1), s = u * u * (3 - 2 * u); me.object.position.lerpVectors(this.start, this.stand, lerp(u, s, 0.75));
    me.yaw += clamp(angDiff(me.yaw, u < 0.8 && this.start.distanceTo(this.stand) > 0.4 ? Math.atan2(this.stand.x - this.start.x, this.stand.z - this.start.z) : faceOther), -3 * dt, 3 * dt);
    other.yaw = this.otherYaw + angDiff(this.otherYaw, faceMe) * smooth(-0.7, 0.5, T);
    const eye = who => who.B.head.getWorldPosition(V()).add(V(0, 0.06, 0)); him.look = T < 9.4 ? eye(her) : null; her.look = T < 9.4 ? (T > 1.6 && T < 4.6 ? this.bouquet.position.clone().lerp(eye(him), 0.55) : eye(him)) : null;
    // times below follow the storyboard: kneel .5, offer 1.6, take 3.2, stand 4.8, look 6.4, turn 8.2
    him.kneel = smooth(0.5, 1.7, T) * (1 - smooth(4.9, 6.2, T));
    const out = smooth(1.15, 2.2, T), take = smooth(3.0, 3.75, T), pass = smooth(3.7, 4.35, T);
    const hk = him.H / 0.99; this.show = smooth(1.0, 1.5, T); this._offerY = lerp(0.80, 1.00, out) * hk - him.H * 0.98; this._offerZ = lerp(0.12, 0.40, out) * hk; this.owner = pass; this.carry = smooth(8.4, 9.4, T);
    him.lean = 0.10 * out * him.kneel; her.lean = 0.10 * take * (1 - pass);
    const hw = smooth(0.95, 1.55, T) * (1 - smooth(4.15, 4.7, T)); this._flowers(); this._hold(him, hw, -0.035); if (take > 0) this._hold(her, take, 0.02, 1 - this.carry); 
    him.mood.happy = T > 3.4 && T < 9 ? 0.0 : 0; her.mood.happy = T > 1.9 && T < 3.2 ? 0.55 : 0; him.mood.relaxed = T > 0 ? 0.5 : 0; her.mood.relaxed = T > 3.2 ? 0.7 : 0;
    this.say(T < 1.6 ? null : T < 3.2 ? this.lines.offer : T < 6.3 ? this.lines.take : T < 8.2 ? this.lines.always : null);
    // two-shot from the side: he is on the left of the picture, she is on the right
    if (this.camera) {
      const mid = him.object.position.clone().lerp(her.object.position, 0.5), side = V().crossVectors(UP, this.axis).normalize(), asp = this.camera.aspect || 1.6, fit = asp < 1 ? 1.62 : 1.0, vfov = THREE.MathUtils.degToRad(this.camera.fov);
      const dist = Math.max(2.35 / 2 / Math.tan(vfov / 2), (asp < 1 ? 2.05 : 3.2) / 2 / (Math.tan(vfov / 2) * asp)); const inside = V().copy(mid).addScaledVector(side, dist); const p = inside.addScaledVector(this.axis, 0.35 - 0.04 * T); p.y = 1.28; const hw2 = HALL.width / 2 - 0.35; p.x = clamp(p.x, -hw2, hw2); p.z = clamp(p.z, 0.35, HALL.length - 0.35);
      const look = mid.clone(); look.y = 1.0; const k = smooth(ap - 1.2, ap + 0.35, t), cam = this.camera, target = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, look, UP)); cam.position.lerpVectors(this.camFrom.p, p, k); cam.quaternion.slerpQuaternions(this.camFrom.q, target, k); this._cam = false;
    }
    if (T > 8.5) {                                               // walk off together: she stays, he comes to her side
      const e2 = this.exitHeading ?? 0; him._gap = 9; this.pos.copy(her.object.position).addScaledVector(V(Math.cos(e2), 0, -Math.sin(e2)), this.gap); collideHall(this.pos, 0.65); this.heading = e2; this.vel = 0; this._finish();
    }
  }
  /** Third-person camera. Pass a frame node (or null) to compose the photo and the couple together. */
  followCamera(dt, { distance = 4.2, height = 2.1, photo = null } = {}) {
    const cam = this.camera; if (!cam || this.mode === 'gift') return; const two = this.mode === 'together', p = two ? this.pos : this.player.object.position, h = two ? this.heading : this.player.yaw, asp = cam.aspect || 1.6, d = distance * (asp < 1 ? 1.12 : 1);
    const want = V(p.x - Math.sin(h) * d, height, p.z - Math.cos(h) * d), look = V(p.x + Math.sin(h) * 1.6, 1.25, p.z + Math.cos(h) * 1.6);
    if (photo) { const f = photo.getWorldPosition(V()); const facing = this.face && !this.goal, k = facing ? 0.62 : asp < 1 ? 0.07 : 0.46; look.lerp(V(f.x, facing ? 2.35 : 1.8, f.z), k); if (facing) want.y += 0.12; else if (asp >= 1) want.addScaledVector(V(Math.sign(f.x), 0, 0), -0.8); }
    cameraBounds(want, this.doorOpen);
    if (!this._cam) { this._cam = true; this.camPos.copy(cam.position); this.camLook.copy(cam.position).add(V(0, 0, -3).applyQuaternion(cam.quaternion)); }
    const a = 1 - Math.exp(-2.6 * dt), b = 1 - Math.exp(-3.6 * dt); this.camPos.lerp(want, a); this.camLook.lerp(look, b); cameraBounds(this.camPos, this.doorOpen); cam.position.copy(this.camPos); cam.lookAt(this.camLook);
  }
}

/* ------------------------------------------------------------------ hall helpers */
/** Gold frame + mat + photo, sized from the photo itself, hung on frame_XX (whose origin is the bottom-centre on the wall). */
export function hangPhoto(hall, index, texture, { mat = 0.13, gold = 0.07 } = {}) {
  const node = hall.getObjectByName('frame_' + String(index).padStart(2, '0')), im = texture.image, ar = im.width / im.height, maxW = node.userData.maxWidth ?? 2.8, minH = 2.35, maxH = 2.9;
  let h = clamp(lerp(maxH, minH, clamp((ar - 0.56) / 0.44, 0, 1)), minH, maxH), pad = 2 * (mat + gold), w = (h - pad) * ar + pad; if (w > maxW) { w = maxW; h = (w - pad) / ar + pad; }
  const g = new THREE.Group(); g.name = 'photo_' + index, texture.colorSpace = THREE.SRGBColorSpace;
  const gm = new THREE.MeshStandardMaterial({ color: '#c6963f', roughness: 0.38, metalness: 0.55 }), sh = new THREE.Shape(), hole = new THREE.Path(), rect = (s, x, y) => { s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); };
  rect(sh, w / 2, h / 2); rect(hole, w / 2 - gold, h / 2 - gold); sh.holes.push(hole);
  const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.055, bevelEnabled: true, bevelSize: 0.010, bevelThickness: 0.012, bevelSegments: 2 }), gm); fr.position.z = 0.012;
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * gold + 0.01, h - 2 * gold + 0.01), new THREE.MeshStandardMaterial({ color: '#f4eee6', roughness: 0.95 })); pm.position.z = 0.030;
  const ph = new THREE.Mesh(new THREE.PlaneGeometry(w - pad, h - pad), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })); ph.position.z = 0.034; ph.name = 'photo';
  g.add(fr, pm, ph); g.position.y = h / 2; g.userData = { width: w, height: h }; node.add(g); return g;
}
/** Text on the sign over the door (canvas texture, RTL-safe). */
export function setSignText(hall, title, small = '', { font = 'Georgia, serif', color = '#f3e6cf' } = {}) {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 444; const x = c.getContext('2d'); x.fillStyle = '#120c10'; x.fillRect(0, 0, 1536, 444); x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (small) { x.font = `34px ${font}`; try { x.letterSpacing = /[\u0600-\u06ff]/.test(small) ? '0px' : '8px'; } catch {} x.fillText(small, 768, 92); } try { x.letterSpacing = '0px'; } catch {}
  x.font = `118px ${font}`; x.fillText(title, 768, 226); x.font = `44px ${font}`; x.fillText('♥', 768, 356);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; const m = hall.getObjectByName('door_sign_face'); m.material = new THREE.MeshBasicMaterial({ map: t }); return m;
}
/** 0 = closed, 1 = open (the leaves swing away from the hall). */
export function setDoor(hall, k) { for (const [n, s] of [['door_left', 1], ['door_right', -1]]) { const d = hall.getObjectByName(n); if (d) d.rotation.y = s * smooth(0, 1, k) * 1.50; } }

/**
 * Dark room, light on the photos and on the door. Cheap enough for phones:
 * every photo gets a painted glow on the wall; only the nearest few get a real SpotLight.
 */
export class GalleryLights {
  constructor(scene, hall, { spots = 4, ambient = 0.45, spotIntensity = 95, doorIntensity = 130, shadows = false } = {}) {
    this.hall = hall; this.spotIntensity = spotIntensity; this.doorIntensity = doorIntensity; hall.updateMatrixWorld(true); this.group = new THREE.Group(); this.group.name = 'gallery_lights'; scene.add(this.group);
    this.group.add(new THREE.HemisphereLight('#ffe9d6', '#3a1a28', ambient));
    this.key = new THREE.SpotLight('#ffeede', 28, 10, 0.60, 0.95, 1.6); this.group.add(this.key, this.key.target); if (shadows) { this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.bias = -0.0008; this.key.shadow.normalBias = 0.02; this.key.shadow.radius = 6; }
    this.points = []; for (let i = 1; i <= 12; i++) { const n = String(i).padStart(2, '0'), f = hall.getObjectByName('frame_' + n), l = hall.getObjectByName('light_' + n); if (f && l) this.points.push({ f, aim: f.localToWorld(V(0, 1.32, 0)), pos: l.getWorldPosition(V()) }); }
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), im = x.createImageData(256, 256);
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const u = (i - 127.5) / 127.5, v = j / 255, half = 0.20 + 0.72 * Math.pow(v, 0.8), a = Math.pow(clamp(1 - Math.abs(u) / half, 0, 1), 1.1) * smooth(0, 0.16, v) * (1 - smooth(0.62, 1, v)); const k = (j * 256 + i) * 4; im.data[k] = 255; im.data[k + 1] = 221; im.data[k + 2] = 178; im.data[k + 3] = 255 * clamp(a, 0, 1); }
    x.putImageData(im, 0, 0); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; this.glowMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    for (const p of this.points) { const g = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 4.7), this.glowMat); g.position.set(0, 1.18, 0.006); g.renderOrder = 1; p.f.add(g); p.glow = g; }
    this.pool = Array.from({ length: spots }, () => { const s = new THREE.SpotLight('#ffe2bd', 0, 8, 0.50, 0.85, 1.7); this.group.add(s, s.target); return { s, p: null, k: 0 }; });
    const d = hall.getObjectByName('door_center').getWorldPosition(V()); this.door = new THREE.SpotLight('#ffd9a8', doorIntensity, 9, 0.52, 0.8, 1.6); this.door.position.set(0, 4.45, d.z - 3.4); this.door.target.position.set(0, 1.9, d.z); this.group.add(this.door, this.door.target);
  }
  /** camera (optional): the key light then comes from the camera side, so faces are always readable. */
  /** focus = world position of the couple, facing = heading in radians. */
  update(dt, focus, facing = 0, camera = null) {
    if (camera) { const e = V().subVectors(camera.position, focus); e.y = 0; const l = Math.max(0.5, e.length()); e.multiplyScalar(Math.min(1, 2.9 / l)).applyAxisAngle(UP, 0.45); const to = V(clamp(focus.x + e.x, -5, 5), 4.3, focus.z > HALL.length - 1 ? clamp(focus.z + e.z, HALL.length + 1.0, ROOM.zEnd - 1) : clamp(focus.z + e.z, 0.3, HALL.length - 0.3)); this.eye = this.eye ? this.eye.lerp(to, 1 - Math.exp(-2 * dt)) : to; }
    const f = V(Math.sin(facing), 0, Math.cos(facing)), rank = this.points.map(p => { const d = V().subVectors(p.aim, focus); d.y = 0; const L = d.length(); return [L - 1.3 * (d.dot(f) / (L + 1e-3)), p]; }).sort((a, b) => a[0] - b[0]).slice(0, this.pool.length).map(a => a[1]);
    for (const o of this.pool) if (o.p && !rank.includes(o.p)) { o.k = damp(o.k, 0, 5, dt); if (o.k < 0.02) o.p = null; } else if (o.p) o.k = damp(o.k, 1, 3, dt);
    for (const p of rank) if (!this.pool.some(o => o.p === p)) { const o = this.pool.find(q => !q.p); if (o) { o.p = p; o.k = 0; o.s.position.copy(p.pos); o.s.target.position.copy(p.aim); } }
    const away = 1 - smooth(HALL.length, HALL.length + 3, focus.z); this.door.intensity = this.doorIntensity * lerp(1, 0.34, smooth(HALL.length - 5, HALL.length - 1.5, focus.z)); this.key.intensity = 28 - 12 * (1 - away); for (const o of this.pool) o.s.intensity = this.spotIntensity * o.k * away;
    this.key.position.copy(this.eye || V(focus.x * 0.75 - f.x * 2.4, 4.4, focus.z - f.z * 2.6)); this.key.target.position.set(focus.x, 0.7, focus.z);
  }
}
