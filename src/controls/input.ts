import * as THREE from "three";

export type MoveAxis = { x: number; y: number };

const LOOK_SENSITIVITY = 0.0032;

/**
 * Keyboard, mouse and touch in one place: WASD/arrows, drag to look, tap to
 * walk there, and a soft joystick in the bottom-left corner on touch screens.
 */
export class Input {
  readonly move: MoveAxis = { x: 0, y: 0 };
  readonly isTouch = matchMedia("(hover: none) and (pointer: coarse)").matches;

  private keys = new Set<string>();
  private lookX = 0;
  private lookY = 0;
  private taps: THREE.Vector2[] = [];
  private el: HTMLElement;
  private stick: HTMLElement | null;
  private stickId: number | null = null;
  private stickOrigin = { x: 0, y: 0 };
  private dragId: number | null = null;
  private dragStart = { x: 0, y: 0, t: 0 };
  private dragMoved = 0;
  private disposed = false;

  constructor(el: HTMLElement) {
    this.el = el;
    this.stick = document.getElementById("stick");
    if (this.isTouch) document.body.classList.add("touch");

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    el.addEventListener("pointerdown", this.onPointerDown);
    el.addEventListener("pointermove", this.onPointerMove);
    el.addEventListener("pointerup", this.onPointerUp);
    el.addEventListener("pointercancel", this.onPointerUp);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
    this.keys.add(e.key.toLowerCase());
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private inStickZone(x: number, y: number): boolean {
    if (!this.isTouch) return false;
    const r = this.el.getBoundingClientRect();
    return x - r.left < r.width * 0.45 && y - r.top > r.height * 0.55;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.el.setPointerCapture?.(e.pointerId);
    if (this.stickId === null && this.inStickZone(e.clientX, e.clientY)) {
      this.stickId = e.pointerId;
      this.stickOrigin = { x: e.clientX, y: e.clientY };
      this.stick?.classList.add("on");
      this.moveStickKnob(0, 0);
      return;
    }
    if (this.dragId === null) {
      this.dragId = e.pointerId;
      this.dragStart = { x: e.clientX, y: e.clientY, t: performance.now() };
      this.dragMoved = 0;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerId === this.stickId) {
      const dx = e.clientX - this.stickOrigin.x;
      const dy = e.clientY - this.stickOrigin.y;
      const max = 44;
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, max / len);
      this.move.x = (dx * k) / max;
      this.move.y = -(dy * k) / max;
      this.moveStickKnob(dx * k, dy * k);
      return;
    }
    if (e.pointerId === this.dragId) {
      const dx = e.clientX - this.dragStart.x;
      const dy = e.clientY - this.dragStart.y;
      this.dragMoved = Math.max(this.dragMoved, Math.hypot(dx, dy));
      this.lookX += e.movementX ?? 0;
      this.lookY += e.movementY ?? 0;
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.stickId) {
      this.stickId = null;
      this.move.x = 0;
      this.move.y = 0;
      this.stick?.classList.remove("on");
      this.moveStickKnob(0, 0);
      return;
    }
    if (e.pointerId === this.dragId) {
      const quick = performance.now() - this.dragStart.t < 400;
      if (this.dragMoved < 12 && quick) {
        const r = this.el.getBoundingClientRect();
        this.taps.push(
          new THREE.Vector2(
            ((e.clientX - r.left) / r.width) * 2 - 1,
            -((e.clientY - r.top) / r.height) * 2 + 1,
          ),
        );
      }
      this.dragId = null;
    }
  };

  private moveStickKnob(dx: number, dy: number) {
    const knob = this.stick?.firstElementChild as HTMLElement | undefined;
    if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  /** Keyboard axes, kept separate so a held key always wins over the stick. */
  update(): void {
    let x = 0;
    let y = 0;
    if (this.keys.has("w") || this.keys.has("arrowup")) y += 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) y -= 1;
    if (this.keys.has("a") || this.keys.has("arrowleft")) x -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) x += 1;
    if (x || y) {
      const len = Math.hypot(x, y);
      this.move.x = x / len;
      this.move.y = y / len;
    } else if (this.stickId === null) {
      this.move.x = 0;
      this.move.y = 0;
    }
  }

  consumeLook(): { x: number; y: number } {
    const out = { x: this.lookX * LOOK_SENSITIVITY, y: this.lookY * LOOK_SENSITIVITY };
    this.lookX = 0;
    this.lookY = 0;
    return out;
  }

  consumeTaps(): THREE.Vector2[] {
    const out = this.taps;
    this.taps = [];
    return out;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.el.removeEventListener("pointerdown", this.onPointerDown);
    this.el.removeEventListener("pointermove", this.onPointerMove);
    this.el.removeEventListener("pointerup", this.onPointerUp);
    this.el.removeEventListener("pointercancel", this.onPointerUp);
  }
}
