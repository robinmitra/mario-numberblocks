/**
 * Numberblock body layout (PRD 4.2), shared by the art generator and the physics body.
 *
 * Standing: 1-3 are one column n blocks high; 4-10 are two columns ceil(n/2) high.
 * Lying flat: 1-3 are n wide and 1 high; 4-10 are ceil(n/2) wide and 2 high.
 * Odd numbers from 5 up carry their extra block centred on top as a "head" when standing,
 * and missing from the back of the top row when flat.
 */

import { BLOCK, PX, U } from '../config';

export interface Cell {
  /** Column/row in block units from the bottom-left. Columns may be fractional (centred head). */
  col: number;
  row: number;
  /** Index of the block (0 = bottom), used for rainbow colours. */
  index: number;
}

export interface Layout {
  cols: number;
  rows: number;
  cells: Cell[];
  /** Block size in art pixels. */
  bs: number;
  /** Which cells carry the face. */
  face: { col: number; row: number; width: number };
}

/** Block size in art pixels: 10 (= 0.62 units at 5x) unless that would break the 2.5-unit height cap. */
export function blockArtSize(n: number): number {
  const rows = n <= 3 ? n : Math.ceil(n / 2);
  const full = Math.round((BLOCK.size * U) / PX); // 10
  const cap = Math.floor((BLOCK.maxStandHeight * U) / PX / rows);
  return Math.min(full, cap);
}

export function layout(n: number, flat: boolean): Layout {
  const bs = blockArtSize(n);
  const cells: Cell[] = [];
  if (!flat) {
    if (n <= 3) {
      for (let i = 0; i < n; i++) cells.push({ col: 0, row: i, index: i });
      return { cols: 1, rows: n, cells, bs, face: { col: 0, row: n - 1, width: 1 } };
    }
    const rows = Math.ceil(n / 2);
    const full = Math.floor(n / 2);
    let i = 0;
    for (let r = 0; r < full; r++) {
      cells.push({ col: 0, row: r, index: i++ });
      cells.push({ col: 1, row: r, index: i++ });
    }
    if (n % 2 === 1) {
      cells.push({ col: 0.5, row: rows - 1, index: i++ });
      return { cols: 2, rows, cells, bs, face: { col: 0.5, row: rows - 1, width: 1 } };
    }
    return { cols: 2, rows, cells, bs, face: { col: 0, row: rows - 1, width: 2 } };
  }
  if (n <= 3) {
    for (let i = 0; i < n; i++) cells.push({ col: i, row: 0, index: i });
    return { cols: n, rows: 1, cells, bs, face: { col: n - 1, row: 0, width: 1 } };
  }
  const cols = Math.ceil(n / 2);
  let i = 0;
  for (let c = 0; c < cols; c++) cells.push({ col: c, row: 0, index: i++ });
  const topStart = n % 2 === 1 ? 1 : 0;
  for (let c = topStart; c < cols; c++) cells.push({ col: c, row: 1, index: i++ });
  return { cols, rows: 2, cells, bs, face: { col: cols - 1, row: 1, width: 1 } };
}

/** Physics box size in pixels. */
export function bodySize(n: number, flat: boolean): { w: number; h: number } {
  const l = layout(n, flat);
  return { w: l.cols * l.bs * PX - 6, h: l.rows * l.bs * PX };
}
