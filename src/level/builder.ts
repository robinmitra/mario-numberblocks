/**
 * Data-driven levels (PRD 17.5). Each level is written with this small builder: it fills a tile grid
 * (ground, blocks, pipes, lava) and a list of named markers (PlayerStart, Checkpoint, Flagpole,
 * Gate N, Pan N, Bridge N...). One loader in the game scene turns both into the world.
 */

import type { CastleStyle, Theme } from '../art/sprites';

export type ItemKind = 'coin' | '+1' | '+2' | 'x2' | 'flower' | 'star' | 'clock';

export type ObjSpec =
  | { t: 'start'; x: number; y: number }
  | { t: 'q'; x: number; y: number; item: ItemKind }
  | { t: 'brick'; x: number; y: number }
  | { t: 'coin'; x: number; y: number }
  | { t: 'pick'; x: number; y: number; kind: '+1' | '+2' | 'x2' }
  | { t: 'enemy'; x: number; y: number; kind: 'walker' | 'spiky' }
  | { t: 'pad'; x: number; y: number; delta: 1 | -1 }
  | { t: 'spring'; x: number; y: number }
  | { t: 'gate'; x: number; y: number; n: number }
  | { t: 'scale'; x: number; y: number; n: number; gateX: number }
  | { t: 'bridge'; x: number; y: number; n: number }
  | { t: 'key'; x: number; y: number }
  | { t: 'lift'; x: number; y: number; axis: 'x' | 'y'; range: number; w: number; speed: number }
  | { t: 'checkpoint'; x: number; y: number }
  | { t: 'flag'; x: number; y: number }
  | { t: 'castle'; x: number; y: number }
  | { t: 'decor'; x: number; y: number; kind: 'bush' | 'torch' | 'weed' | 'throne' | 'cloud' | 'rainbow' }
  | { t: 'sign'; x: number; y: number; text: string };

export interface LevelDef {
  id: string;
  name: string;
  theme: Theme;
  sky: number;
  song: string;
  castle: CastleStyle;
  water?: boolean;
  /** Draw a background style. */
  backdrop: 'hills' | 'sunset' | 'castle' | 'sky' | 'reef' | 'meadow';
  width: number;
  build: (b: LevelBuilder) => void;
  /** Co-op only levels are hidden from single-player. */
  coopOnly?: boolean;
}

export interface BuiltLevel {
  def: LevelDef;
  cols: number;
  rows: number;
  tiles: string[][];
  objects: ObjSpec[];
}

/** Ground top row for most levels (rows 12-14 are ground). */
export const G = 12;

const ITEM_CHARS: Record<string, ItemKind> = { '?': 'coin', '1': '+1', '2': '+2', D: 'x2', F: 'flower', '*': 'star', T: 'clock' };

export class LevelBuilder {
  tiles: string[][];
  objects: ObjSpec[] = [];

  constructor(
    readonly cols: number,
    readonly rows = 15,
  ) {
    this.tiles = Array.from({ length: rows }, () => Array.from({ length: cols }, () => '.'));
  }

  set(x: number, y: number, ch: string): this {
    if (x >= 0 && x < this.cols && y >= 0 && y < this.rows) this.tiles[y][x] = ch;
    return this;
  }

  get(x: number, y: number): string {
    return this.tiles[y]?.[x] ?? '.';
  }

  /** Solid ground from column x0 to x1 (inclusive), with its top at row `top`. */
  ground(x0: number, x1: number, top = G): this {
    for (let x = x0; x <= x1; x++) for (let y = top; y < this.rows; y++) this.set(x, y, '#');
    return this;
  }

  /** A trench: like a pit, but with a floor at the bottom row (for the underwater level). */
  trench(x0: number, x1: number): this {
    this.pit(x0, x1);
    for (let x = x0; x <= x1; x++) this.set(x, this.rows - 1, '#');
    return this;
  }

  /** Clear everything in a column range (a pit). */
  pit(x0: number, x1: number): this {
    for (let x = x0; x <= x1; x++) for (let y = 0; y < this.rows; y++) if (this.tiles[y][x] === '#') this.set(x, y, '.');
    return this;
  }

  lava(x0: number, x1: number, top = G + 1): this {
    for (let x = x0; x <= x1; x++) {
      for (let y = 0; y < this.rows; y++) if (this.tiles[y][x] === '#') this.set(x, y, '.');
      for (let y = top; y < this.rows; y++) this.set(x, y, '~');
    }
    return this;
  }

  /** Solid blocks in a rectangle. */
  fill(x: number, y: number, w: number, h: number, ch = 'B'): this {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) this.set(x + i, y + j, ch);
    return this;
  }

  /** Staircase of `n` steps going up (dir 1) or down (dir -1) to the right, standing on `base`. */
  stairs(x: number, n: number, dir: 1 | -1, base = G): this {
    for (let i = 0; i < n; i++) {
      const h = dir === 1 ? i + 1 : n - i;
      this.fill(x + i, base - h, 1, h);
    }
    return this;
  }

  /** A pipe two tiles wide and `h` tiles tall standing on `base`. */
  pipe(x: number, h: number, base = G): this {
    for (let j = 1; j <= h; j++) {
      this.set(x, base - j, '[');
      this.set(x + 1, base - j, ']');
    }
    return this;
  }

  /**
   * Place a row of things. Chars: ? 1 2 D F * T = ? blocks (coin, +1, +2, x2, fire flower, star, clock),
   * b brick, B block, o coin, w walker, s spiky, k key, + / - pads, S spring, space/. = nothing.
   */
  row(x: number, y: number, str: string): this {
    [...str].forEach((ch, i) => {
      const cx = x + i;
      if (ch in ITEM_CHARS) this.objects.push({ t: 'q', x: cx, y, item: ITEM_CHARS[ch] });
      else if (ch === 'b') this.objects.push({ t: 'brick', x: cx, y });
      else if (ch === 'B') this.set(cx, y, 'B');
      else if (ch === 'o') this.objects.push({ t: 'coin', x: cx, y });
      else if (ch === 'w') this.objects.push({ t: 'enemy', x: cx, y, kind: 'walker' });
      else if (ch === 's') this.objects.push({ t: 'enemy', x: cx, y, kind: 'spiky' });
      else if (ch === 'k') this.objects.push({ t: 'key', x: cx, y });
      else if (ch === '+') this.objects.push({ t: 'pad', x: cx, y, delta: 1 });
      else if (ch === '-') this.objects.push({ t: 'pad', x: cx, y, delta: -1 });
      else if (ch === 'S') this.objects.push({ t: 'spring', x: cx, y });
    });
    return this;
  }

  add(o: ObjSpec): this {
    this.objects.push(o);
    return this;
  }

  start(x: number, y = G - 1): this {
    return this.add({ t: 'start', x, y });
  }

  enemy(x: number, kind: 'walker' | 'spiky' = 'walker', y = G - 1): this {
    return this.add({ t: 'enemy', x, y, kind });
  }

  pick(x: number, y: number, kind: '+1' | '+2' | 'x2'): this {
    return this.add({ t: 'pick', x, y, kind });
  }

  gate(x: number, n: number, y = G - 1): this {
    return this.add({ t: 'gate', x, y, n });
  }

  bridge(x: number, n: number, y = G - 1): this {
    return this.add({ t: 'bridge', x, y, n });
  }

  scale(x: number, n: number, gateX: number, y = G - 1): this {
    return this.add({ t: 'scale', x, y, n, gateX });
  }

  lift(x: number, y: number, axis: 'x' | 'y', range: number, w = 3, speed = 2): this {
    return this.add({ t: 'lift', x, y, axis, range, w, speed });
  }

  checkpoint(x: number, y = G - 1): this {
    return this.add({ t: 'checkpoint', x, y });
  }

  flag(x: number, y = G - 1): this {
    return this.add({ t: 'flag', x, y });
  }

  castle(x: number, y = G - 1): this {
    return this.add({ t: 'castle', x, y });
  }

  decor(x: number, kind: 'bush' | 'torch' | 'weed' | 'throne' | 'cloud' | 'rainbow', y = G - 1): this {
    return this.add({ t: 'decor', x, y, kind });
  }

  sign(x: number, text: string, y = G - 1): this {
    return this.add({ t: 'sign', x, y, text });
  }
}

export function buildLevel(def: LevelDef): BuiltLevel {
  const b = new LevelBuilder(def.width, 15);
  def.build(b);
  return { def, cols: b.cols, rows: b.rows, tiles: b.tiles, objects: b.objects };
}
