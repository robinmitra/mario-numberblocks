/**
 * Tiny helpers for building pixel-art textures from string grids at 1 texture pixel per art pixel.
 * Sprites are drawn at scale PX (5) with nearest-neighbour filtering, so they stay crisp.
 */

import Phaser from 'phaser';

export type Palette = Record<string, string>;

export interface Sheet {
  tex: Phaser.Textures.CanvasTexture;
  ctx: CanvasRenderingContext2D;
}

export function sheet(scene: Phaser.Scene, key: string, w: number, h: number): Sheet {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h)!;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  return { tex, ctx };
}

export function finish(s: Sheet): void {
  s.tex.refresh();
  s.tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** Draw a grid of palette characters; '.' and ' ' are transparent. */
export function grid(ctx: CanvasRenderingContext2D, rows: string[], pal: Palette, ox = 0, oy = 0, flipX = false): void {
  const w = Math.max(...rows.map((r) => r.length));
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x];
      if (c === '.' || c === ' ') continue;
      const color = pal[c];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + (flipX ? w - 1 - x : x), oy + y, 1, 1);
    }
  });
}

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Add a named frame to a sheet. */
export function frame(s: Sheet, name: string, x: number, y: number, w: number, h: number): void {
  s.tex.add(name, 0, x, y, w, h);
}

export const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

export function shade(c: number, f: number): string {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * f));
  const b = Math.min(255, Math.round((c & 255) * f));
  return `rgb(${r},${g},${b})`;
}

/** 3x5 pixel font for digits and maths symbols (used on pickups, pads and the ÷2 enemy). */
const GLYPHS: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
  '+': ['...', '.#.', '###', '.#.', '...'],
  '-': ['...', '...', '###', '...', '...'],
  'x': ['...', '#.#', '.#.', '#.#', '...'],
  '/': ['.#.', '...', '###', '...', '.#.'], // ÷
  '?': ['##.', '..#', '.#.', '...', '.#.'],
  '>': ['#..', '##.', '###', '##.', '#..'],
  '<': ['..#', '.##', '###', '.##', '..#'],
};

export function pixelText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, scale = 1): number {
  let cx = x;
  for (const ch of text) {
    const g = GLYPHS[ch];
    if (!g) {
      cx += 2 * scale;
      continue;
    }
    g.forEach((row, gy) => {
      for (let gx = 0; gx < 3; gx++) {
        if (row[gx] === '#') rect(ctx, cx + gx * scale, y + gy * scale, scale, scale, color);
      }
    });
    cx += 4 * scale;
  }
  return cx - x - scale;
}

export function pixelTextWidth(text: string, scale = 1): number {
  return text.length * 4 * scale - scale;
}
