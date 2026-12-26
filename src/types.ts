export type Bit = 0 | 1;

export interface ButtonState {
  readonly held: boolean;
  readonly pressed: boolean; // true on the first update after a press
}

export interface InputState {
  readonly up: ButtonState;
  readonly down: ButtonState;
  readonly left: ButtonState;
  readonly right: ButtonState;
  readonly a: ButtonState;
  readonly b: ButtonState;
  readonly gameMenu: ButtonState;
}

export type Sound = {
  duration: number; // milliseconds, positive
  volume?: 0 | 1 | 2 | 3 | 4; // 0 silent, default 4
  attack?: number; // ms from silence to peak, default 0
  decay?: number; // final ms fading to silence, default 0
} & (
  | {
      waveform?: "pulse"; // default
      frequency: number; // starting Hz
      endFrequency?: number; // linear slide, default same as frequency
      duty?: 0.125 | 0.25 | 0.5; // default 0.5 (square)
      vibrato?: number; // pitch depth in Hz at 6 Hz, default 0
    }
  | {
      waveform: "noise";
    }
);

export type Note = Sound | readonly [freqHz: number, durationMs: number];

export interface CartAPI {
  openGameMenu(): void; // Pause and show the standard options.
  readonly sequencer?: {
    readonly time: number | null; // Audio clock in seconds, null when unavailable.
    readonly generation: number; // Changes when the host silences playback.
    schedule(sound: Sound, time: number): void;
    stop(): void;
  };
  load?(): string | null;
  save?(data: string): boolean;
  /** Story facts shared between carts, e.g. who called the ferry in Bell Tide. */
  recall?(fact: string): string | null;
  remember?(fact: string, value: string): boolean;
  readonly utcDay?: number; // UTC days since Unix epoch for shared daily boards.
  readonly bestScore?: number; // Highest completed score for this cart.
  readonly input: InputState;
  beep(freqHz: number, durationMs: number): void;
  sound(effect: Sound): void;
  play(notes: readonly Note[]): void;
  vibrate(pattern: number | readonly number[]): void;
  rand(): number; // Seeded PRNG [0, 1); use instead of Math.random()
  setScore(score: number): void;
  gameOver(finalScore: number): void;
}

export interface GfxAPI {
  readonly petKind: string; // Selected companion for custom animated sprites.
  /** Draw the player's 13 × 9 companion at the given top-left corner. */
  pet(x: number, y: number, scale?: number, color?: Bit): void;
  /** Draw the player's 13 × 13 portrait. */
  owner(x: number, y: number, scale?: number, color?: Bit): void;
  clear(color?: Bit): void;
  pset(x: number, y: number, color?: Bit): void;
  line(x0: number, y0: number, x1: number, y1: number, color?: Bit): void;
  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    color?: Bit,
    fill?: boolean,
  ): void;
  circle(x: number, y: number, r: number, color?: Bit, fill?: boolean): void;
  sprite(
    bitmap: readonly Bit[],
    x: number,
    y: number,
    w: number,
    h: number,
    color?: Bit,
  ): void;
  text(str: string, x: number, y: number, color?: Bit, scale?: number): void; // Built-in 5x7 or 8x8 bitmap font
}

export interface CartMeta {
  id: string;
  title: string; // Max 12 chars including the + suffix for steered editions
  author: "human" | "ai-raw" | "ai-steered";
  version: number;
}

export interface Cart {
  meta: CartMeta;
  create(): CartInstance;
}

export interface CartInstance {
  /** Receive Game as a third button instead of automatically pausing. */
  readonly handlesGameButton?: boolean;
  /** Up to three read-only pages. Labels fit ten characters. */
  readonly menuPages?: readonly { label: string; draw(gfx: GfxAPI): void }[];
  /** Animated titles receive updates while waiting for the start button. */
  readonly animatedTitle?: boolean;
  init(api: CartAPI, showTitle?: boolean): void;
  /** The host still records scores and handles retry and library input. */
  drawResult?(gfx: GfxAPI, frame: number): void;
  update(api: CartAPI, dt: number): void;
  draw(gfx: GfxAPI): void;
}
