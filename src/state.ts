/** One explicit state machine. No scattered booleans anywhere else. */

export const STATES = [
  "LOADING",
  "START",
  "EXPLORE_SOLO",
  "GIFT_CUTSCENE",
  "EXPLORE_TOGETHER",
  "ROOM_TRANSITION",
  "FOREVER_ROOM",
  "QUESTION",
  "LOVE_MORE",
  "LETTER",
  "FREE_ROAM",
] as const;

export type State = (typeof STATES)[number];

const ALLOWED: Record<State, State[]> = {
  LOADING: ["START"],
  START: ["EXPLORE_SOLO"],
  EXPLORE_SOLO: ["GIFT_CUTSCENE", "ROOM_TRANSITION", "FREE_ROAM"],
  GIFT_CUTSCENE: ["EXPLORE_TOGETHER"],
  EXPLORE_TOGETHER: ["ROOM_TRANSITION", "FREE_ROAM"],
  ROOM_TRANSITION: ["FOREVER_ROOM"],
  FOREVER_ROOM: ["QUESTION", "LETTER", "FREE_ROAM"],
  QUESTION: ["LOVE_MORE", "LETTER"],
  LOVE_MORE: ["LETTER", "FREE_ROAM"],
  LETTER: ["FREE_ROAM"],
  FREE_ROAM: ["LETTER", "QUESTION"],
};

export type StateListener = (to: State, from: State) => void;

export class Machine {
  private current: State = "LOADING";
  private listeners = new Set<StateListener>();

  get state(): State {
    return this.current;
  }

  is(...states: State[]): boolean {
    return states.includes(this.current);
  }

  /** Input is locked during every transition and cutscene. */
  get inputLocked(): boolean {
    return this.is("LOADING", "START", "GIFT_CUTSCENE", "ROOM_TRANSITION", "QUESTION", "LOVE_MORE", "LETTER");
  }

  on(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  go(next: State): void {
    if (next === this.current) return;
    if (!ALLOWED[this.current].includes(next)) {
      console.warn(`[state] ${this.current} -> ${next} is not an allowed transition`);
      return;
    }
    const from = this.current;
    this.current = next;
    this.listeners.forEach((l) => l(next, from));
  }

  /**
   * Development only: jump straight into a state, for testing a scene in
   * isolation with ?state=QUESTION. Stripped from production builds.
   */
  forceDev(next: State): void {
    if (!import.meta.env.DEV) return;
    if (!STATES.includes(next)) return;
    const from = this.current;
    this.current = next;
    this.listeners.forEach((l) => l(next, from));
  }
}

/** Reads ?state= in development only; production always starts at LOADING. */
export function requestedState(): State | null {
  if (!import.meta.env.DEV) return null;
  const raw = new URLSearchParams(location.search).get("state");
  if (!raw) return null;
  const upper = raw.toUpperCase() as State;
  return STATES.includes(upper) ? upper : null;
}
