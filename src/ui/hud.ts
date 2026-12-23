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

  /**
   * The gate. A browser-side check: it keeps out a casual tap, nothing more.
   * Returns once the right password is entered.
   */
  showGate(password: string | readonly string[], label: string, errorText: string): Promise<void> {
    const gate = el("gate");
    gate.classList.remove("hidden");
    el("gate-label").textContent = label;
    const input = el("gate-input") as HTMLInputElement;
    const button = el("gate-go") as HTMLButtonElement;
    const error = el("gate-error");

    const normalise = (v: string) =>
      v
        .replace(/[\s\u0660-\u0669]/g, (c) => {
          const code = c.charCodeAt(0);
          return code >= 0x0660 && code <= 0x0669 ? String(code - 0x0660) : "";
        })
        .replace(/\//g, "-")
        .split("-")
        .filter(Boolean)
        .map((part) => String(Number(part)))
        .join("-");

    const accepted = (Array.isArray(password) ? password : [password]).map(normalise);
    return new Promise((resolve) => {
      const attempt = () => {
        if (accepted.includes(normalise(input.value))) {
          gate.classList.add("hidden");
          setTimeout(() => gate.remove(), 700);
          resolve();
        } else {
          error.textContent = errorText;
          input.value = "";
          input.focus();
        }
      };
      // digits only from a numeric keypad: put the separators in as he types,
      // so 112026 becomes 1/1/2026. A typed slash or dash is left alone.
      input.setAttribute("inputmode", "numeric");
      input.setAttribute("autocomplete", "off");
      input.addEventListener("input", () => {
        const raw = input.value;
        if (/[^0-9]/.test(raw)) return;
        const d = raw.replace(/\D/g, "");
        if (d.length < 6) {
          input.value = d;
          return;
        }
        const year = d.slice(-4);
        const rest = d.slice(0, -4);
        const day = rest.length <= 1 ? rest : rest.length === 2 ? rest.slice(0, 1) : rest.slice(0, 2);
        const month = rest.length <= 1 ? "" : rest.length === 2 ? rest.slice(1) : rest.slice(2);
        input.value = month ? `${day}/${month}/${year}` : `${day}/${year}`;
      });
      button.addEventListener("click", attempt);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") attempt();
      });
      input.focus();
    });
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
    const titleEl = el("caption-title");
    titleEl.textContent = title;
    titleEl.style.display = title ? "" : "none";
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

export type LetterContent = {
  kicker: string;
  title: string;
  salutation: string;
  paragraphs: string[];
  signature: string;
  backLabel: string;
};

export function showLetter(letter: LetterContent, onBack: () => void): void {
  const root = el("letter");
  el("letter-kicker").textContent = letter.kicker;
  el("letter-title").textContent = letter.title;
  el("letter-salutation").textContent = letter.salutation;
  const body = el("letter-paragraphs");
  body.textContent = "";
  letter.paragraphs.forEach((text) => {
    const p = document.createElement("p");
    p.textContent = text;
    body.appendChild(p);
  });
  el("letter-sign").textContent = letter.signature;
  const back = el("letter-back") as HTMLButtonElement;
  back.textContent = letter.backLabel;
  back.addEventListener("click", onBack, { once: true });
  root.classList.add("show");
}

export function hideLetter(): void {
  el("letter").classList.remove("show");
}
