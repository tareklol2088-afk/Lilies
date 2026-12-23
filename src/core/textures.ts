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

  ctx.strokeStyle = "rgba(190,170,150,0.16)";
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
