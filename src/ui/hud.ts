/** All DOM overlays: loading, captions, hints, the letter. */

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function leave(node: HTMLElement): void {
  node.classList.add("hidden");
  setTimeout(() => node.remove(), 800);
}

export const hud = {
  progress(k: number): void {
    const pct = Math.round(Math.min(1, Math.max(0, k)) * 100);
    el("bar-fill").style.width = `${pct}%`;
    el("pct").textContent = `${pct}%`;
  },
  loadingDone(): void {
    leave(el("loading"));
  },
  fail(text: string): void {
    el("pct").textContent = text;
  },

  caption(title: string, text: string): void {
    const box = el("caption");
    const on = Boolean(title || text);
    if (on) {
      el("caption-title").textContent = title;
      el("caption-title").hidden = !title;
      el("caption-text").textContent = text;
    }
    box.classList.toggle("on", on);
  },
  subtitle(text: string | null): void {
    const box = el("subtitle");
    if (text) box.textContent = text;
    box.classList.toggle("on", Boolean(text));
  },
  hint(text: string): void {
    const box = el("hint");
    if (text) box.textContent = text;
    box.classList.toggle("on", Boolean(text));
  },
};
