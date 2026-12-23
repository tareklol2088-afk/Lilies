/**
 * museum-forever.js: the candle room behind the door.
 *   ForeverRoom : flames, falling petals, the "Do you love me?" screen, hearts, sign
 *   openLetter  : the paper letter (DOM overlay, RTL-ready)
 *   Experience  : runs the whole visit: gallery, bouquet, hand in hand, door, question, letter
 * Needs three and ./museum-animations.js. Load forever-room.glb and add it to the scene at (0,0,0).
 */
import * as THREE from 'three';
import { Couple, GalleryLights, HALL, ROOM, setDoor } from './museum-animations.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const back = t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

/* ------------------------------------------------------------------ texts */
export const TEXT_EN = {
  steps: ['Do you love me? ❤️', 'Wait… are you sure? 🥺', 'nah that’s not right…', 'try again 😭', 'be serious…', 'okay now you’re just playing…', 'okay last chance…'],
  yes: 'YES', no: 'NO', loveTitle: 'I love you more! ♡', loveSub: 'Every little moment, every lifetime.', next: 'CONTINUE', signSmall: 'OPEN YOUR HEART', sign: 'A letter for you', rtl: false,
};
export const TEXT_AR = {
  steps: ['بتحبيني؟ ❤️', 'استني… متأكدة؟ 🥺', 'لأ مش كده خالص…', 'جربي تاني 😭', 'اتكلمي جد بقى…', 'إنتي بتهزري صح؟…', 'آخر فرصة…'],
  yes: 'أيوه', no: 'لأ', loveTitle: 'وأنا بحبك أكتر! ♡', loveSub: 'في كل لحظة، والعمر كله.', next: 'كمّلي', signSmall: 'افتحي قلبك', sign: 'جواب ليكي', rtl: true,
};
/** Button sizes measured from the reference video: % of the screen's inner width / height. */
export const STEP_SIZES = [
  { yes: [16.8, 16.9], no: [16.8, 16.5] }, { yes: [24.1, 21.0], no: [12.4, 14.2] }, { yes: [32.0, 25.4], no: [9.3, 11.6] }, { yes: [40.5, 29.9], no: [7.2, 9.2] },
  { yes: [48.4, 32.1], no: [6.2, 8.0] }, { yes: [56.2, 35.1], no: [5.0, 7.0] }, { yes: [72.2, 36.7], no: [4.1, 6.0] },
];
const C = { bg: '#fce6ee', text: '#6b1d3c', yes: '#6fcc9f', no: '#d94a5a', next: '#9b3558', ink: '#2a1a20' };

/* ------------------------------------------------------------------ the cat (own drawing) */
function drawCat(x, cx, cy, s, frame, shy) {
  const w = i => Math.sin(i * 12.9 + frame * 2.3) * 1.5; x.save(); x.translate(cx, cy + (shy ? 0 : Math.sin(frame * 1.7) * 1.5)); x.scale(s, s); if (shy) x.rotate(-0.13 + 0.03 * Math.sin(frame * 1.9));
  x.lineJoin = x.lineCap = 'round'; x.strokeStyle = C.ink; x.lineWidth = 4.2; x.fillStyle = '#fff';
  // body
  x.beginPath(); x.moveTo(-40, 44); x.quadraticCurveTo(-47 + w(1), 74, -41, 92); x.lineTo(41, 92); x.quadraticCurveTo(48 + w(2), 74, 40, 44); x.closePath(); x.fill(); x.stroke();
  // head with short tufts of fur
  const pts = []; for (let i = 0; i <= 64; i++) { const a = -Math.PI / 2 + i / 64 * Math.PI * 2, fur = (Math.abs(Math.cos(a)) > 0.72 ? (i % 4 === 0 ? 5.5 : i % 4 === 2 ? -1.5 : 0) : 0); pts.push([Math.cos(a) * (62 + fur + w(i) * 0.4), Math.sin(a) * (47 + fur * 0.4) + 6]); }
  const ear = d => { x.beginPath(); x.moveTo(d * 18, -34); x.quadraticCurveTo(d * 38 + w(3), -70, d * 47, -66); x.quadraticCurveTo(d * 60, -46 + w(4), d * 58, -12); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#ffd3dc'; x.beginPath(); x.moveTo(d * 33, -38); x.quadraticCurveTo(d * 43, -57, d * 46, -56); x.quadraticCurveTo(d * 52, -42, d * 50, -26); x.closePath(); x.fill(); x.fillStyle = '#fff'; };
  ear(-1); ear(1); x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = 'rgba(255,150,170,.55)'; for (const d of [-1, 1]) { x.beginPath(); x.ellipse(d * 41, 23, 10, 6.5, 0, 0, 7); x.fill(); } x.fillStyle = C.ink;
  if (!shy) {
    const blink = frame % 9 === 8; for (const d of [-1, 1]) { x.beginPath(); if (blink) { x.moveTo(d * 25 - 7, 7); x.quadraticCurveTo(d * 25, 12, d * 25 + 7, 7); x.stroke(); } else { x.ellipse(d * 25, 7, 6.2, 8, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(d * 25 + 2, 4, 2.3, 0, 7); x.fill(); x.fillStyle = C.ink; } }
    x.lineWidth = 3.4; x.beginPath(); x.moveTo(-10, 18); x.quadraticCurveTo(-5, 25, 0, 18); x.quadraticCurveTo(5, 25, 10, 18); x.stroke(); x.fillStyle = '#e8657d'; x.beginPath(); x.moveTo(-5.5, 23); x.quadraticCurveTo(0, 38, 5.5, 23); x.quadraticCurveTo(0, 25, -5.5, 23); x.fill(); x.stroke();
    // little heart held in front
    x.save(); x.translate(0, 68 + w(5) * 0.6); x.fillStyle = '#e4405f'; heart(x, 0, 0, 15); x.fill(); x.lineWidth = 3; x.stroke(); x.restore(); x.fillStyle = '#fff'; x.lineWidth = 3.8; for (const d of [-1, 1]) { x.beginPath(); x.ellipse(d * 18, 70, 9, 7.5, d * 0.4, 0, 7); x.fill(); x.stroke(); }
  } else {
    x.lineWidth = 3.4; x.beginPath(); x.moveTo(-7, 33); x.quadraticCurveTo(0, 40, 7, 33); x.stroke(); x.fillStyle = '#fff'; x.lineWidth = 4;
    for (const d of [-1, 1]) { const arm = () => { x.beginPath(); x.moveTo(d * 33, 74); x.quadraticCurveTo(d * 47, 44, d * 25, 16); x.stroke(); }; x.lineWidth = 27; x.strokeStyle = C.ink; arm(); x.lineWidth = 19; x.strokeStyle = '#fff'; arm(); x.strokeStyle = C.ink; x.lineWidth = 4; }
    for (const d of [-1, 1]) { x.save(); x.translate(d * 21, 9 + w(6) * 0.5); x.rotate(d * 0.32); x.beginPath(); x.ellipse(0, -1, 17, 16, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(0, -1, 17, 16, 0, Math.PI * 0.86, Math.PI * 2.14); x.stroke(); x.lineWidth = 2.8; for (const k of [-6, 0, 6]) { x.beginPath(); x.moveTo(k, -13); x.lineTo(k * 0.9, -6); x.stroke(); } x.restore(); x.lineWidth = 4; }
    x.fillStyle = '#e4405f'; for (const [hx, hy, hs] of [[-74, -34, 9], [76, -44, 11], [66, -4, 6]]) { heart(x, hx, hy + Math.sin(frame + hx) * 3, hs); x.fill(); }
  }
  x.restore();
}
function heart(x, cx, cy, r) { x.beginPath(); x.moveTo(cx, cy + r * 0.95); x.bezierCurveTo(cx - r * 1.6, cy - r * 0.1, cx - r * 0.8, cy - r * 1.25, cx, cy - r * 0.4); x.bezierCurveTo(cx + r * 0.8, cy - r * 1.25, cx + r * 1.6, cy - r * 0.1, cx, cy + r * 0.95); x.closePath(); }

/* ------------------------------------------------------------------ question screen */
export class QuestionScreen {
  /** onYes(), onNo(step), onContinue() are optional. */
  constructor(anchor, { text = TEXT_EN, onYes = () => {}, onNo = () => {}, onContinue = () => {} } = {}) {
    Object.assign(this, { anchor, text, onYes, onNo, onContinue }); this.group = new THREE.Group(); this.group.name = 'question_screen'; anchor.add(this.group);
    this.canvas = document.createElement('canvas'); this.ctx = this.canvas.getContext('2d'); this.step = 0; this.state = 'ask'; this.t = 1; this.fade = 1; this.frame = 0; this.clock = 0; this.enabled = false; this.gone = 0; this.press = null; this.setPortrait(false);
  }
  setPortrait(p) {
    if (this.portrait === p) return; this.portrait = p; this.group.clear(); const w = p ? 3.30 : 5.40, h = p ? 3.55 : 2.40; this.size = [w, h];
    this.canvas.width = p ? 1056 : 1440; this.canvas.height = p ? 1136 : 640; this.tex?.dispose(); this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const box = (sx, sy, d, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, d), m); o.position.z = z; this.group.add(o); return o; }, gold = new THREE.MeshStandardMaterial({ color: '#c6963f', roughness: 0.38, metalness: 0.5, emissive: '#3a2408', emissiveIntensity: 0.7 });
    box(w + 0.28, h + 0.28, 0.06, 0.03, gold); box(w + 0.20, h + 0.20, 0.03, 0.062, new THREE.MeshBasicMaterial({ color: '#0b0709' }));
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false })); this.mesh.position.z = 0.080; this.group.add(this.mesh); this.dirty = true;
  }
  reset() { this.step = 0; this.state = 'ask'; this.t = 1; this.fade = 1; this.gone = 0; this.dirty = true; }
  /** Button rectangles in canvas pixels, tweened between steps. */
  layout() {
    const W = this.canvas.width, H = this.canvas.height, A = STEP_SIZES[Math.max(0, this.step - 1)], B = STEP_SIZES[this.step], k = this.t < 1 ? back(this.t) : 1, mix = (a, b) => lerp(a, b, k), out = {};
    if (this.state === 'love') { const w = (this.portrait ? 0.52 : 0.247) * W, h = this.portrait ? 0.105 * H : 0.146 * H; out.next = [W / 2 - w / 2, (this.portrait ? 0.74 : 0.698) * H, w, h]; return out; }
    if (!this.portrait) {
      const yw = mix(A.yes[0], B.yes[0]) / 100 * W, yh = mix(A.yes[1], B.yes[1]) / 100 * H, nw = mix(A.no[0], B.no[0]) / 100 * W, nh = mix(A.no[1], B.no[1]) / 100 * H, gap = this.gone >= 1 ? 0 : 0.035 * W * (1 - this.gone), nn = nw * (1 - this.gone), L = W / 2 - (yw + gap + nn) / 2, top = 0.617 * H, x0 = clamp(L, 0.02 * W, W);
      out.yes = [x0, top, yw, yh]; if (this.gone < 1) out.no = [x0 + yw + gap, top + yh / 2 - nh * (1 - this.gone) / 2, nn, nh * (1 - this.gone)];
    } else {                                                      // phone held upright: YES above, NO below, same growth
      const Y = [[44, 12], [52, 14], [60, 16.5], [68, 19], [76, 21.5], [84, 24], [92, 27]], N = [[44, 12], [35, 10], [28, 8.4], [23, 7], [19, 6], [16, 5.2], [13, 4.4]], a = Math.max(0, this.step - 1), b = this.step, m = (T, i) => mix(T[a][i], T[b][i]) / 100;
      const yw = m(Y, 0) * W, yh = m(Y, 1) * H, nw = m(N, 0) * W * (1 - this.gone), nh = m(N, 1) * H * (1 - this.gone); out.yes = [W / 2 - yw / 2, 0.535 * H, yw, yh]; if (this.gone < 1) out.no = [W / 2 - nw / 2, 0.535 * H + yh + 0.035 * H, nw, nh];
    }
    return out;
  }
  pressNo() { if (this.state !== 'ask' || this.gone) return; if (this.step < STEP_SIZES.length - 1) { this.step++; this.t = 0; this.fade = 0; } else this.gone = 0.001; this.onNo(this.step); this.dirty = true; }
  pressYes() { if (this.state !== 'ask') return; this.state = 'love'; this.fade = 0; this.dirty = true; this.onYes(); }
  pressContinue() { if (this.state !== 'love') return; this.onContinue(); }
  /** uv = hit on the screen. pad = extra touch area in canvas px. Returns the button name. */
  hit(uv, pad = 0) {
    const x = uv.x * this.canvas.width, y = (1 - uv.y) * this.canvas.height, L = this.layout(), inside = (r, p = 0) => r && x >= r[0] - p && x <= r[0] + r[2] + p && y >= r[1] - p && y <= r[1] + r[3] + p;
    if (L.next) return inside(L.next, pad) ? 'next' : null; if (inside(L.no)) return 'no'; if (inside(L.yes)) return 'yes'; if (inside(L.no, pad)) return 'no'; return inside(L.yes, pad) ? 'yes' : null;
  }
  update(dt) {
    this.clock += dt; const f = Math.floor(this.clock / 0.28); if (f !== this.frame) { this.frame = f; this.dirty = true; }
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / 0.28); this.dirty = true; } if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / 0.18); this.dirty = true; } if (this.gone > 0 && this.gone < 1) { this.gone = Math.min(1, this.gone + dt / 0.35); this.dirty = true; }
    if (this.dirty) { this.dirty = false; this.draw(); }
  }
  draw() {
    const x = this.ctx, W = this.canvas.width, H = this.canvas.height, T = this.text, p = this.portrait, sans = T.rtl ? 'Cairo, "Segoe UI", Tahoma, Arial, sans-serif' : 'Arial, Helvetica, sans-serif', serif = T.rtl ? 'Amiri, Georgia, serif' : 'Georgia, serif'; x.direction = T.rtl ? 'rtl' : 'ltr';
    x.fillStyle = C.bg; x.fillRect(0, 0, W, H); const v = x.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H / 2, W * 0.62); v.addColorStop(0, 'rgba(255,255,255,.38)'); v.addColorStop(1, 'rgba(240,190,208,.20)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
    const love = this.state === 'love'; drawCat(x, W / 2, H * (p ? 0.205 : 0.215), (p ? 1.55 : 0.98) * (love ? 1.06 : 1), this.frame, love); x.textAlign = 'center'; x.textBaseline = 'middle';
    const fit = (s, px, font, max) => { x.font = font(px); const w = x.measureText(s).width; if (w > max) x.font = font(px * max / w); }, bold = s => `bold ${s}px ${sans}, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"`;
    x.globalAlpha = this.fade; x.fillStyle = C.text; const q = love ? T.loveTitle : T.steps[this.step]; fit(q, p ? 74 : 56, bold, W * 0.90); x.fillText(q, W / 2, H * (p ? 0.445 : 0.475) + (1 - this.fade) * 10);
    if (love) { x.fillStyle = '#7d4257'; fit(T.loveSub, p ? 42 : 29, s => `${s}px ${serif}`, W * 0.88); x.fillText(T.loveSub, W / 2, H * (p ? 0.565 : 0.592)); } x.globalAlpha = 1;
    const btn = (r, col, label, cap, id) => { if (!r || r[2] < 4) return; const d = this.press === id ? 3 : 0; x.fillStyle = 'rgba(80,20,45,.16)'; x.beginPath(); x.roundRect(r[0], r[1] + 6, r[2], r[3], 14); x.fill(); x.fillStyle = col; x.beginPath(); x.roundRect(r[0], r[1] + d, r[2], r[3], Math.min(14, r[3] / 2.4)); x.fill(); x.fillStyle = '#fff'; let s = Math.min(cap, r[3] * 0.56); x.font = bold(s); const w = x.measureText(label).width; if (w > r[2] * 0.72) x.font = bold(s * r[2] * 0.72 / w); x.fillText(label, r[0] + r[2] / 2, r[1] + d + r[3] / 2 + s * 0.04); };
    const L = this.layout(), cap = p ? 70 : 52; btn(L.next, C.next, T.next, p ? 54 : 44, 'next'); btn(L.yes, C.yes, T.yes, cap, 'yes'); btn(L.no, C.no, T.no, cap, 'no'); this.tex.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------ room */
export class ForeverRoom {
  constructor(scene, room, { text = TEXT_EN, petals = 46, onYes, onNo, onContinue } = {}) {
    this.scene = scene; this.room = room; this.time = 0; this.group = new THREE.Group(); this.group.name = 'forever_fx'; scene.add(this.group); room.updateMatrixWorld(true); this.text = text;
    this.screen = new QuestionScreen(room.getObjectByName('screen_anchor'), { text, onNo, onContinue, onYes: () => { this.burst(); onYes?.(); } });
    // flames + halos + pools of light on the floor
    const soft = (draw, s = 128) => { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const glow = soft((x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,205,140,1)'); g.addColorStop(0.22, 'rgba(255,150,80,.50)'); g.addColorStop(0.55, 'rgba(255,100,60,.14)'); g.addColorStop(1, 'rgba(255,80,50,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
    const flame = soft((x, s) => { x.translate(s / 2, s * 0.56); const g = x.createRadialGradient(0, s * 0.10, 0, 0, 0, s * 0.42); g.addColorStop(0, '#fffbe6'); g.addColorStop(0.35, '#ffd873'); g.addColorStop(0.75, '#ff8a2b'); g.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -s * 0.50); x.bezierCurveTo(s * 0.05, -s * 0.24, s * 0.20, -s * 0.05, s * 0.16, s * 0.16); x.bezierCurveTo(s * 0.12, s * 0.34, -s * 0.12, s * 0.34, -s * 0.16, s * 0.16); x.bezierCurveTo(-s * 0.20, -s * 0.05, -s * 0.05, -s * 0.24, 0, -s * 0.50); x.fill(); });
    const mk = (map, op) => new THREE.SpriteMaterial({ map, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); const fm = mk(flame, 1), gm = mk(glow, 0.62), pm = new THREE.MeshBasicMaterial({ map: glow, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.flames = [];
    room.traverse(n => { if (/^flame_\d+/.test(n.name)) { const p = n.getWorldPosition(V()), a = new THREE.Sprite(fm), b = new THREE.Sprite(gm); a.center.set(0.5, 0.18); a.position.copy(p); b.position.copy(p).add(V(0, 0.03, 0)); this.group.add(a, b); let c = null; if (p.y < 0.7) { c = new THREE.Mesh(pg, pm); c.position.set(p.x, 0.022, p.z); this.group.add(c); } this.flames.push({ a, b, c, s: Math.random() * 100 }); } });
    this.lights = [-1, 1].map(s => { const l = new THREE.PointLight('#ff9a55', 0, 8, 1.6); l.position.set(s * 2.6, 0.95, ROOM.zStart + 4); this.group.add(l); return l; }); this.wash = new THREE.PointLight('#ffb9c9', 0, 11, 1.5); this.wash.position.set(0, 3.4, ROOM.zEnd - 3.4); this.group.add(this.wash);
    // falling petals
    const g = new THREE.CircleGeometry(0.045, 9); g.scale(0.78, 1, 1); { const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 9 * (P.getX(i) ** 2 + P.getY(i) ** 2)); g.computeVertexNormals(); }
    this.petals = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#f58fa8', side: THREE.DoubleSide }), petals); this.petals.frustumCulled = false; this.P = Array.from({ length: petals }, () => ({ p: V((Math.random() - 0.5) * 6, Math.random() * 4.6, ROOM.zStart + 1 + Math.random() * 10.5), v: 0.22 + Math.random() * 0.25, s: Math.random() * 9, k: 0.7 + Math.random() * 0.8 })); this.group.add(this.petals);
    // hearts that burst out of the screen
    const sh = new THREE.Shape(); sh.moveTo(0, -0.5); sh.bezierCurveTo(-0.85, 0.05, -0.42, 0.65, 0, 0.22); sh.bezierCurveTo(0.42, 0.65, 0.85, 0.05, 0, -0.5); this.hearts = new THREE.InstancedMesh(new THREE.ShapeGeometry(sh, 8), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 90); this.hearts.frustumCulled = false; this.hearts.visible = false; this.Hs = [];
    ['#e4405f', '#ff7d99', '#ffb3c4', '#c2264a'].forEach((c, i) => { for (let k = i; k < 90; k += 4) this.hearts.setColorAt(k, new THREE.Color(c)); }); this.group.add(this.hearts);
    this.setSign(text.sign, text.signSmall); this.focusK = 0; this._ray = new THREE.Raycaster();
  }
  setSign(title, small) {
    const c = document.createElement('canvas'); c.width = 1168; c.height = 560; const x = c.getContext('2d'), ar = /[\u0600-\u06ff]/.test(title + small), f = ar ? 'Amiri, Georgia, serif' : 'Georgia, serif'; x.fillStyle = '#120c10'; x.fillRect(0, 0, 1168, 560); x.fillStyle = '#f3e6cf'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `38px ${f}`; try { x.letterSpacing = ar ? '0px' : '5px'; } catch {} x.fillText(small, 584, 150); try { x.letterSpacing = '0px'; } catch {} x.font = `104px ${f}`; x.fillText(title, 584, 290); x.font = `44px ${f}`; x.fillText('♥', 584, 418);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; this.room.getObjectByName('letter_sign_face').material = new THREE.MeshBasicMaterial({ map: t });
  }
  burst() { this.hearts.visible = true; const [w, h] = this.screen.size; this.Hs = Array.from({ length: 90 }, () => ({ p: V((Math.random() - 0.5) * w, 2.55 + (Math.random() - 0.5) * h * 0.7, ROOM.zEnd - 0.25), v: V((Math.random() - 0.5) * 3.0, 1.2 + Math.random() * 2.6, -1.2 - Math.random() * 3.2), r: Math.random() * 6, w: (Math.random() - 0.5) * 5, s: 0.07 + Math.random() * 0.13, t: 0 })); }
  /** Camera pose that shows the screen straight on. */
  questionView(camera) {
    const a = camera.aspect, p = a < 0.9; this.screen.setPortrait(p); const [w, h] = this.screen.size, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), cover = p ? 0.94 : 0.60, d = Math.max((w + 0.28) / cover / (2 * tan * a), (h + 0.28) / 0.70 / (2 * tan)); return { pos: V(0, p ? 2.35 : 2.25, ROOM.zEnd - d), look: V(0, p ? 2.35 : 2.25, ROOM.zEnd) };
  }
  /** Tap/click. ndc = pointer in -1..1. Returns true when a button was pressed. */
  tap(ndc, camera, viewportHeight = innerHeight) {
    if (!this.screen.enabled) return false; this._ray.setFromCamera(ndc, camera); const h = this._ray.intersectObject(this.screen.mesh)[0]; if (!h) return false;
    const world = 2 * h.distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / viewportHeight, px = this.screen.canvas.width / this.screen.size[0] * world, L = this.screen.layout(), small = L.no ? Math.min(L.no[2], L.no[3]) : 1e3, b = this.screen.hit(h.uv, Math.max(6 * px, (44 * px - small) / 2));   // 44 px touch target even when NO is tiny
    if (!b) return false; this.screen.press = b; this.screen.dirty = true; setTimeout(() => { this.screen.press = null; this.screen.dirty = true; }, 120); if (b === 'yes') this.screen.pressYes(); else if (b === 'no') this.screen.pressNo(); else this.screen.pressContinue(); return true;
  }
  update(dt, focus, camera = null) {
    this.time += dt; const t = this.time, near = smooth(HALL.length - 8, HALL.length - 1, focus.z), inside = smooth(ROOM.zStart - 1.5, ROOM.zStart + 1.5, focus.z); this.group.visible = this.room.visible = near > 0.001; if (near <= 0.001) return;
    for (const f of this.flames) { const n = 0.86 + 0.10 * Math.sin(t * 9 + f.s) + 0.07 * Math.sin(t * 23.7 + f.s * 3), y = 1 + 0.10 * Math.sin(t * 13 + f.s * 2); f.a.scale.set(0.105 * n, 0.165 * n * y, 1); f.a.material.rotation = 0; f.b.scale.setScalar(0.74 * n); if (f.c) f.c.scale.set(1.35 * n, 1, 1.35 * n); }
    const z = clamp(focus.z + 1.2, ROOM.zStart + 1.5, ROOM.zEnd - 2.5); this.lights.forEach((l, i) => { l.position.z = z; l.intensity = (0.25 + 0.75 * inside) * near * (4.6 + 0.5 * Math.sin(t * 11 + i * 2) + 0.3 * Math.sin(t * 27 + i)); }); this.wash.intensity = near * (5 + 5 * inside);
    const m = this._m ||= new THREE.Object3D(); this.P.forEach((q, i) => { q.p.y -= q.v * dt; q.p.x += Math.sin(t * 0.9 + q.s) * 0.12 * dt; if (q.p.y < 0.02) { q.p.set((Math.random() - 0.5) * 6, 4.6, ROOM.zStart + 1 + Math.random() * 10.5); } m.position.copy(q.p); m.rotation.set(t * 1.1 + q.s, t * 0.7 + q.s * 2, Math.sin(t + q.s)); m.scale.setScalar(q.k * (camera ? smooth(1.3, 2.4, q.p.distanceTo(camera.position)) : 1) + 1e-4); m.updateMatrix(); this.petals.setMatrixAt(i, m.matrix); }); this.petals.instanceMatrix.needsUpdate = true;
    if (this.Hs.length) { let live = 0; this.Hs.forEach((q, i) => { q.t += dt; q.v.y -= 2.3 * dt; q.v.multiplyScalar(1 - 0.5 * dt); q.p.addScaledVector(q.v, dt); q.r += q.w * dt; const k = smooth(0, 0.15, q.t) * (1 - smooth(1.9, 2.8, q.t)); live += k > 0; m.position.copy(q.p); m.rotation.set(0, Math.PI + Math.sin(q.r) * 0.8, Math.sin(q.r * 0.7) * 0.5); m.scale.setScalar(Math.max(1e-4, q.s * k)); m.updateMatrix(); this.hearts.setMatrixAt(i, m.matrix); }); this.hearts.instanceMatrix.needsUpdate = true; if (!live && this.Hs[0].t > 1) { this.Hs = []; this.hearts.visible = false; } }
    this.screen.update(dt);
  }
}

/* ------------------------------------------------------------------ letter */
export const LETTER_AR = {
  rtl: true, monogram: 'M ♡ U', head: ['متحفنا', 'مراسلات خاصة · رقم ٠١'], eyebrow: 'حتة صغيرة من العمر كله', title: 'ليكي إنتي', close: 'نرجع لمتحفنا', sign: 'طارق',
  body: ['حبيبتي،', 'أنا بحبك. وكل يوم بيعدي بتأكد من ده أكتر.', 'عمرنا ما هنسيب بعض تاني. اللي فات علّمني إن مكاني جنبك، ومش هسيبه.', 'هنفضل سوا، في الحلو وفي الصعب، ومهما المسافة كانت بينا.', 'ومستني اليوم اللي هنتقابل فيه. اليوم اللي أشوفك فيه قدامي بجد، مش في صورة.', 'لحد ما ييجي اليوم ده، المكان ده بتاعنا. كل ما أوحشك، ادخلي وهتلاقيني مستنيكي.', 'بحبك.'],
};
/** Opens the paper letter over the page. Returns a function that closes it. */
export function openLetter(letter = LETTER_AR, { parent = document.body, onClose = () => {} } = {}) {
  const el = (tag, css, txt) => { const e = document.createElement(tag); e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }, font = letter.rtl ? 'Amiri, "Geeza Pro", Georgia, serif' : 'Georgia, Gelasio, serif';
  const wrap = el('div', 'position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(18,8,16,.62);-webkit-backdrop-filter:blur(9px);backdrop-filter:blur(9px);opacity:0;transition:opacity .35s ease;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)'); wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', letter.title);
  const paper = el('article', `position:relative;box-sizing:border-box;width:min(94vw,720px);max-height:91dvh;overflow:auto;overscroll-behavior:contain;background:radial-gradient(120% 80% at 30% 0,#fff8ec,#fcf1e1 55%,#f6e4cc);color:#1e1216;box-shadow:0 30px 80px rgba(0,0,0,.55);padding:clamp(24px,5vw,40px) clamp(26px,9vw,70px) 40px;font-family:${font};transform:translateY(22px) scale(.985);transition:transform .5s cubic-bezier(.2,.9,.3,1);scrollbar-width:thin;scrollbar-color:#cdb08a transparent;outline:1px solid rgba(60,30,30,.22);outline-offset:-11px`); paper.dir = letter.rtl ? 'rtl' : 'ltr'; paper.tabIndex = -1;
  const head = el('header', 'display:flex;align-items:center;gap:14px;border-bottom:1px solid rgba(40,20,25,.55);padding-bottom:16px'), mono = el('div', 'width:47px;height:47px;flex:none;border:1px solid #3a2228;border-radius:50%;display:grid;place-items:center;font:italic 15px Georgia,serif;letter-spacing:-.5px;white-space:nowrap', letter.monogram); mono.dir = 'ltr';
  const ht = el('div', `font:${letter.rtl ? '14px' : '11px'}/1.75 ${letter.rtl ? font : 'Arial,sans-serif'};letter-spacing:${letter.rtl ? 0 : '2px'};color:#5b4147`); letter.head.forEach(h => ht.append(el('div', '', h))); head.append(mono, ht);
  paper.append(head, el('div', `margin-top:20px;font:${letter.rtl ? '15px' : '11px'} ${letter.rtl ? font : 'Arial,sans-serif'};letter-spacing:${letter.rtl ? 0 : '2px'};color:#6b5056`, letter.eyebrow), el('h2', `margin:8px 0 22px;font-weight:400;font-style:${letter.rtl ? 'normal' : 'italic'};font-size:clamp(32px,6.4vw,46px);line-height:1.2`, letter.title));
  letter.body.forEach(t => paper.append(el('p', `margin:0 0 1.15em;font-size:${letter.rtl ? 'clamp(19px,2.6vw,21px)' : '18.5px'};line-height:${letter.rtl ? 1.85 : 1.55}`, t)));
  const foot = el('footer', 'display:flex;align-items:center;justify-content:space-between;gap:20px;margin-top:10px'), seal = el('div', 'width:66px;height:66px;flex:none;border-radius:47% 53% 50% 50%/52% 48% 52% 48%;display:grid;place-items:center;font-size:27px;color:#f3c3cb;background:radial-gradient(circle at 35% 30%,#d2435d,#a51e35 55%,#7a1024);box-shadow:0 4px 10px rgba(90,10,30,.4),inset 0 0 0 6px rgba(120,10,35,.35)', '♥'); foot.append(el('div', `font-size:30px;font-style:${letter.rtl ? 'normal' : 'italic'}`, letter.sign), seal);
  const btn = el('button', `display:block;margin:30px auto 4px;padding:13px 30px;min-height:46px;border:0;border-radius:8px;background:#9b3558;color:#fff;font:600 16px ${letter.rtl ? font : 'Arial,sans-serif'};cursor:pointer`, letter.close); paper.append(foot, btn); wrap.append(paper); parent.append(wrap);
  const prev = document.activeElement; requestAnimationFrame(() => requestAnimationFrame(() => { wrap.style.opacity = 1; paper.style.transform = 'none'; paper.focus({ preventScroll: true }); }));
  let closed = false; const close = () => { if (closed) return; closed = true; removeEventListener('keydown', key); wrap.style.opacity = 0; setTimeout(() => wrap.remove(), 380); prev?.focus?.(); onClose(); }, key = e => { if (e.key === 'Escape') close(); if (e.key === 'Tab') { e.preventDefault(); btn.focus(); } }; addEventListener('keydown', key); btn.onclick = close; return close;
}

/* ------------------------------------------------------------------ whole visit */
/**
 * lead: who the visitor plays, 'her' (default) or 'him'.
 * const visit = new Experience({ scene, camera, hall, room, him, her, text, letter, onSubtitle });
 * every frame: visit.update(dt, input)      on tap: visit.tap(ndc)
 * visit.stage: 'solo' | 'gift' | 'together' | 'forever' | 'question' | 'love' | 'letter' | 'free'
 */
export class Experience {
  constructor({ scene, camera, hall, room, him, her, lead = 'her', text = TEXT_EN, letter = LETTER_AR, lines, lights = {}, onLetter = null, onSubtitle = () => {}, onStage = () => {} }) {
    Object.assign(this, { scene, camera, hall, room, him, her, letter, onStage, onLetter }); this.stage = 'solo'; this.door = 0; this.q = 0; this._ray = new THREE.Raycaster();
    this.lead = lead; const me = lead === 'her' ? her : him, other = lead === 'her' ? him : her;
    me.place(-1.5, 1.5, 0.98); other.place(3.35, 4.9, Math.atan2(-1.5 - 3.35, 1.5 - 4.9));     // the lead starts facing the one who waits beside photo 1
    this.couple = new Couple(him, her, { camera, lines, lead, onSubtitle, onDone: () => this.set('together') }).addTo(scene); this.lights = new GalleryLights(scene, hall, lights);
    this.forever = new ForeverRoom(scene, room, { text, onYes: () => { this.him.mood.happy = this.her.mood.happy = 1; this.set('love'); }, onContinue: () => this.showLetter() });
    this.frames = Array.from({ length: 12 }, (_, i) => hall.getObjectByName('frame_' + String(i + 1).padStart(2, '0'))); camera.position.set(-4.4, 2.1, 0.4); camera.lookAt(1.6, 1.25, 3.4);
  }
  set(s) { if (s !== this.stage) { this.stage = s; this.onStage(s); } }
  get focus() { return this.couple.mode === 'together' ? this.couple.pos : this.couple.player.object.position; }
  get facing() { return this.couple.mode === 'together' ? this.couple.heading : this.couple.player.yaw; }
  showLetter() { if (this.stage === 'letter') return; this.set('letter'); this.forever.screen.enabled = false; const open = this.onLetter || openLetter; this._close = open(this.letter, { onClose: () => { this.set('free'); this.him.mood.happy = this.her.mood.happy = 0.35; } }); }
  /** Walk to photo n (1..12) and look at it together, or to the door with 0. */
  goTo(n) {
    if (!['solo', 'together', 'free'].includes(this.stage)) return; if (this.stage === 'solo') { const o = this.couple.other.object.position; this.couple.walkTo(o.x, o.z); return; }
    if (!n) { this.couple.walkTo(0, HALL.length - 0.6); return; } const p = this.frames[n - 1].getWorldPosition(V()); this.couple.walkTo(p.x - Math.sign(p.x) * 3.0, p.z, { x: p.x, z: p.z });
  }
  /** Pointer tap: presses the screen, opens the envelope, walks to a photo or a spot on the floor. */
  tap(ndc) {
    if (this.stage === 'gift' || this.stage === 'letter') return null; if (this.forever.tap(ndc, this.camera)) return 'button'; if (this.stage === 'question' || this.stage === 'love') return null; this._ray.setFromCamera(ndc, this.camera);
    if (this.stage === 'free') { const e = this._ray.intersectObjects(['envelope', 'letter_sign_face', 'wax_seal', 'letter_table'].map(n => this.room.getObjectByName(n)).filter(Boolean), true)[0]; if (e) { this.showLetter(); return 'letter'; } }
    const o = this._ray.ray, near = this.frames.map((f, i) => ({ f, i, h: this._ray.intersectObject(f, true)[0] })).filter(a => a.h).sort((a, b) => a.h.distance - b.h.distance)[0], k = o.direction.y < -0.02 ? -o.origin.y / o.direction.y : 1e3, floor = o.at(k, V());
    if (near && near.h.distance < k) { this.goTo(near.i + 1); return near.i + 1; } if (k < 40) { this.couple.walkTo(floor.x, floor.z); return 'floor'; } return null;
  }
  update(dt, input = null) {
    const c = this.couple, f = this.focus; dt = Math.min(dt, 0.05);
    if (this.stage === 'solo') { const o = c.other; o.look = this._head ||= V(); c.player.B.head.getWorldPosition(this._head); }                         // the one who waits watches the lead
    if (this.stage === 'solo' && f.distanceTo(c.other.object.position) < 2.5) { c.goal = null; c.playGift(); this.set('gift'); }
    // door opens when they come close
    const want = c.mode === 'together' && f.z > HALL.length - 5.2 ? 1 : (f.z < HALL.length - 7 ? 0 : this.door > 0 ? 1 : 0); this.door = clamp(this.door + (want ? dt / 1.5 : -dt / 1.5), 0, 1); setDoor(this.hall, this.door); c.doorOpen = this.door > 0.75;
    if (this.stage === 'together' && this.door > 0.8 && f.z > HALL.length - 2.1 && f.z < ROOM.zStart + 0.3 && !(input && input.forward < 0) && !(c.goal && c.goal.z > ROOM.zStart)) c.walkTo(0, ROOM.stand);   // the door is open: go in
    if (this.stage === 'together' && f.z > ROOM.zStart + 0.2) { this.set('forever'); }
    if (this.stage === 'forever') { input = null; if (!c.goal && Math.abs(f.z - ROOM.stand) > 0.15) c.walkTo(0, ROOM.stand); if (f.z > ROOM.stand - 0.6) { this.set('question'); this._t = 0; } }
    const ask = this.stage === 'question' || this.stage === 'love' || this.stage === 'letter'; if (ask) input = null; c.update(dt, input);
    this.q = clamp(this.q + (ask ? dt / 0.95 : -dt / 0.9), 0, 1); this.forever.screen.enabled = (this.stage === 'question' && this.q > 0.85) || this.stage === 'love';
    let photo = null; if (!ask && this.stage !== 'forever' && f.z < HALL.length - 2.5) { let best = 3.6; for (const n of this.frames) { const p = n.getWorldPosition(V()), d = Math.hypot(p.x - f.x, p.z - f.z - (c.face ? 0 : 0.6)); if (d < best) { best = d; photo = n; } } } this.nearPhoto = photo ? this.frames.indexOf(photo) + 1 : 0;
    if (this.q < 1) c.followCamera(dt, { photo, distance: f.z > HALL.length ? 3.6 : 4.2 });
    if (this.q > 0) { const v = this.forever.questionView(this.camera), k = smooth(0, 1, this.q), cam = this.camera, q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(v.pos, v.look, V(0, 1, 0))); if (this.q >= 1) { cam.position.copy(v.pos); cam.quaternion.copy(q); } else { const a = cam.position.clone(), b = cam.quaternion.clone(); cam.position.lerpVectors(a, v.pos, k); cam.quaternion.slerpQuaternions(b, q, k); } }
    else if (this.camera.aspect && f.z > HALL.length - 9) this.forever.screen.setPortrait(this.camera.aspect < 0.9);
    // the pair must not block the picture while the camera stands behind them
    const hide = this.q > 0.35; this.him.object.visible = this.her.object.visible = !hide; c.bouquet.visible = c.bouquet.visible && !hide;
    const both = this.stage === 'solo' ? (this._mid ||= V()).lerpVectors(f, c.other.object.position, 0.45) : f; this.lights.key.angle += ((this.stage === 'solo' ? 0.95 : 0.60) - this.lights.key.angle) * Math.min(1, 3 * dt); this.lights.key.distance = 13; this.lights.update(dt, both, this.facing, this.camera);   // while they are apart, light both of them
    this.forever.update(dt, f, this.camera);
  }
}
