/**
 * All tuning numbers live here, so balancing never needs code changes elsewhere.
 * World values follow the PRD in "world units"; U converts them to pixels.
 */

/** Reference canvas: the whole UI is laid out for 1920x1080 and scaled to fit any screen. */
export const GAME_W = 1920;
export const GAME_H = 1080;

/** Pixels per world unit. One tile = one unit. 1080 / 80 = 13.5 units visible top to bottom. */
export const U = 80;
/** Art pixels per world unit: 16x16 pixel art tiles, drawn 5x. */
export const PX = 5;

export const PHYS = {
  gravity: 42,
  runSpeed: 7,
  jumpHeight: 4.4,
  shortHopGravity: 2.6,
  coyote: 0.1,
  jumpBuffer: 0.13,
  accelGround: 40,
  accelAir: 28,
  accelStop: 34,
  maxFall: 22,
  springHeight: 6.8,
  water: { gravity: 0.35, maxSink: 4.5, stroke: 5.2 },
  fireball: { speed: 11, bounce: 7, life: 2.5, max: 2 },
  stepUp: 0.5,
};

export const PLUMBER_BOX = {
  small: { w: 0.68, h: 0.95 },
  big: { w: 0.68, h: 1.55 },
};

/** Numberblock geometry. */
export const BLOCK = { size: 0.62, maxStandHeight: 2.5, max: 10 };

export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

export interface DiffRule {
  label: string;
  color: number;
  enemySpeed: number;
  star: number;
  clock: number;
  safeTime: number;
  jumpBoost: number;
  bubbleRescue: boolean;
  earlyHints: boolean;
  walkerHit: number;
  plumberStraightToSmall: boolean;
  scoreMult: number;
}

export const DIFF: Record<Difficulty, DiffRule> = {
  easy: {
    label: 'Easy', color: 0x2fb83a, enemySpeed: 0.6, star: 12, clock: 400, safeTime: 3.0, jumpBoost: 1.15,
    bubbleRescue: true, earlyHints: true, walkerHit: 1, plumberStraightToSmall: false, scoreMult: 1,
  },
  medium: {
    label: 'Medium', color: 0xf2a20c, enemySpeed: 1.0, star: 8, clock: 300, safeTime: 1.6, jumpBoost: 1,
    bubbleRescue: false, earlyHints: false, walkerHit: 1, plumberStraightToSmall: false, scoreMult: 1.5,
  },
  hard: {
    label: 'Hard', color: 0xe8503a, enemySpeed: 1.5, star: 5, clock: 200, safeTime: 1.6, jumpBoost: 1,
    bubbleRescue: false, earlyHints: false, walkerHit: 2, plumberStraightToSmall: true, scoreMult: 2,
  },
};

export const ENEMY_BASE_SPEED = 1.6;

export const COOP = { plumberJump: 1.15, numberSpeed: 0.85, numberJump: 0.9 };

export const SCORE = { coin: 10, enemy: 20, powerUp: 50, puzzle: 100, timePerSecond: 5 };

export const PALETTE = {
  titleYellow: 0xffe14a,
  titleShadow: 0x2a3a8a,
  cream: 0xfff3d6,
  brown: 0x5a3a1a,
  green: 0x2fb83a,
  slate: 0x4a5a7a,
  red: 0xe8503a,
  menuSky: 0x5b9bf0,
  grass: 0x4cc23a,
  plumberRed: 0xe02818,
  plumberBlue: 0x2850e0,
  skin: 0xffc08a,
  coin: 0xffcc1a,
};

export const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

export const FONT = '"Fredoka", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';

/** Numberblock colours 1-10 (7 is rainbow: one colour per block). */
export const NUMBER_COLORS: Record<number, number> = {
  1: 0xe8312a,
  2: 0xf7941d,
  3: 0xffd21f,
  4: 0x3cb44b,
  5: 0x29a8e0,
  6: 0x8a4fc7,
  7: 0xe8312a,
  8: 0xf0509a,
  9: 0x8c8c94,
  10: 0xffffff,
};
export const RAINBOW = [0xe8312a, 0xf7941d, 0xffd21f, 0x3cb44b, 0x29a8e0, 0x3f51b5, 0x8a4fc7];

/** Text colour for a number's big announcement word (white 10 gets a red outline elsewhere). */
export function numberTextColor(n: number): string {
  if (n === 7) return '#ff7ad9';
  if (n === 10) return '#ffffff';
  return css(NUMBER_COLORS[n] ?? 0xffffff);
}

export const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** Debug tools (warp, set number, state view) are only compiled into dev builds. */
export const DEBUG = import.meta.env.DEV;
