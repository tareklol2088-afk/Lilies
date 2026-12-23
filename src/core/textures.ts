import * as THREE from "three";
import { colors } from "../content.config";

function letterSpacing(ctx: CanvasRenderingContext2D, value: string): void {
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = value;
}

const SERIF = 'Georgia, "Gelasio", "Times New Roman", serif';

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d")! };
}

/** The black and gold signs: a tiny line of capitals, a serif title, a heart. */
export function makeSignTexture(kicker: string, title: string): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const { c, ctx } = canvas(w, h);
  ctx.fillStyle = "#120a10";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(184,134,47,0.75)";
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(249,231,192,0.62)";
  ctx.font = `600 20px ${SERIF}`;
  letterSpacing(ctx, "7px");
  ctx.fillText(kicker.toUpperCase(), w / 2, 92);

  letterSpacing(ctx, "0px");
  ctx.fillStyle = colors.goldHighlight;
  ctx.font = `italic 400 58px ${SERIF}`;
  ctx.fillText(title, w / 2, 164);

  ctx.font = `400 26px ${SERIF}`;
  ctx.fillStyle = "rgba(249,231,192,0.8)";
  ctx.fillText("\u2661", w / 2, 208);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Very faint cream marble: base colour with a few soft veins. */
export function makeMarbleTexture(base: string): THREE.CanvasTexture {
  const size = 512;
  const { c, ctx } = canvas(size, size);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  ctx.strokeStyle = "rgba(196,178,158,0.10)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    let x = rnd() * size;
    let y = rnd() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += (rnd() - 0.5) * 120;
      y += (rnd() - 0.5) * 120;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** The black hero card. Type, not an image, so it stays crisp at any size. */
export function makeHeroCardTexture(text: string, w = 1024, h = 640, dateText = ""): THREE.CanvasTexture {
  const { c, ctx } = canvas(w, h);
  ctx.fillStyle = "#0B0709";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(184,134,47,0.55)";
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = colors.goldHighlight;
  const size = Math.min(Math.round(h * 0.62), Math.floor((w - 120) / Math.max(4, text.length) * 1.55));
  ctx.font = `400 ${size}px Amiri, Georgia, serif`;
  ctx.fillText(text, w / 2, dateText ? h * 0.40 : h / 2);
  if (dateText) {
    // the date, written the way he writes it, no arithmetic anywhere, and
    // forced left to right inside an LTR isolate so RTL cannot flip it
    const dsize = Math.round(size * 0.52);
    ctx.direction = "ltr";
    ctx.fillStyle = "rgba(249,231,192,0.82)";
    ctx.font = `400 ${dsize}px Cairo, Amiri, Georgia, serif`;
    ctx.fillText("\u2066" + dateText + "\u2069", w / 2, h * 0.76);
    ctx.direction = "rtl";
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
