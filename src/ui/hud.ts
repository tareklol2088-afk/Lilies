/** All DOM overlay: loading, start, captions, the rotate hint. */

const el = (id: string) => document.getElementById(id)!;

export const hud = {
  setProgress(pct: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    el("bar-fill").style.width = `${clamped}%`;
    el("pct").textContent = `${clamped}%`;
  },

  hideLoading(): void {
    const loading = el("loading");
    loading.classList.add("hidden");
    setTimeout(() => loading.remove(), 700);
  },

  showStart(onEnter: () => void): void {
    const start = el("start");
    start.classList.remove("hidden");
    const button = el("enter") as HTMLButtonElement;
    button.focus({ preventScroll: true });
    button.addEventListener("click", onEnter, { once: true });
  },

  hideStart(): void {
    const start = el("start");
    start.classList.add("hidden");
    setTimeout(() => start.remove(), 700);
  },

  showCaption(title: string, caption: string): void {
    const box = el("caption");
    el("caption-title").textContent = title;
    el("caption-text").textContent = caption;
    box.classList.remove("out");
    box.style.opacity = "1";
  },

  hideCaption(): void {
    const box = el("caption");
    box.classList.add("out");
    box.style.opacity = "0";
  },

  showRotateHint(): void {
    const hint = el("hint");
    hint.classList.add("show");
    el("hint-close").addEventListener(
      "click",
      () => {
        hint.classList.remove("show");
        setTimeout(() => hint.remove(), 400);
      },
      { once: true },
    );
  },
};
