import type { Photo } from "../content.config";

/** Full-screen photo with its caption. Tap anywhere or press Escape to close. */
export function openPhoto(photo: Photo, onClose: () => void): void {
  const wrap = document.createElement("div");
  wrap.className = "viewer";
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  wrap.setAttribute("aria-label", photo.caption || photo.title || "صورة");
  const img = new Image();
  img.src = photo.src;
  img.alt = photo.caption || photo.title || "";
  img.onerror = () => { img.onerror = null; img.src = photo.srcSmall; };
  wrap.append(img);
  if (photo.caption || photo.title) {
    const p = document.createElement("p");
    p.textContent = [photo.title, photo.caption].filter(Boolean).join(" — ");
    wrap.append(p);
  }
  const x = document.createElement("button");
  x.type = "button";
  x.textContent = "✕";
  x.setAttribute("aria-label", "إغلاق");
  wrap.append(x);
  const close = () => {
    removeEventListener("keydown", key);
    wrap.classList.remove("on");
    setTimeout(() => wrap.remove(), 300);
    onClose();
  };
  const key = (e: KeyboardEvent) => e.key === "Escape" && close();
  addEventListener("keydown", key);
  wrap.addEventListener("click", close);
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add("on"));
  x.focus({ preventScroll: true });
}
