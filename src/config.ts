/** Logical game resolution. 16:9 so it fits TVs, laptops and iPads (letterboxed). */
export const GAME_W = 960;
export const GAME_H = 540;

/** Size of one level tile in pixels. 18 rows x 30px = 540px = exactly one screen tall. */
export const TILE = 30;

export const GRAVITY = 1600;

export const HERO = {
  maxSpeed: 230,
  jumpVelocity: 760,
  /** Seconds after walking off a ledge during which a jump still counts. Very forgiving for little hands. */
  coyoteTime: 0.12,
  /** Seconds a jump press is remembered before landing. */
  jumpBuffer: 0.15,
  stompBounce: 520,
  stompBounceHeld: 720,
};

export const BUDDY = {
  speed: 210,
};

/** One colour per player slot. */
export const SLOT_COLORS = [0xe63946, 0x1d7cf2, 0x2a9d58, 0xf2a20c] as const;
export const SLOT_NAMES = ['Red', 'Blue', 'Green', 'Gold'] as const;
export const MAX_PLAYERS = 4;

/** Our own palette for the number creatures ("Numblings"), indexed by value. */
export const NUMBLING_COLORS: Record<number, string> = {
  1: '#ffb703',
  2: '#8ecae6',
  3: '#a7c957',
  4: '#c77dff',
  5: '#ff8fab',
  6: '#f4a261',
  7: '#90be6d',
  8: '#e76f51',
  9: '#577590',
};
export const MAX_NUMBLING = 9;
