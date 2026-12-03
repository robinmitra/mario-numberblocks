/**
 * Simple axis-aligned box physics on a tile grid plus a list of dynamic solids (PRD 6: no physics
 * engine needed). Bodies move X then Y; collisions report walls, ceilings (with the solids that
 * were bumped, for ? blocks and bricks) and the ground (for pads, pans and lifts that carry riders).
 */

import { PHYS, U } from '../config';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Solid extends Rect {
  /** One-way solids (lifts, scale pans) only stop things landing from above. */
  oneWay?: boolean;
  active: boolean;
  /** Movement this frame, used to carry riders. */
  dx: number;
  dy: number;
  /** Anything the game wants to know about the solid (a block, a gate...). */
  owner?: unknown;
}

export class Body implements Rect {
  vx = 0;
  vy = 0;
  onGround = false;
  /** What we stand on: a dynamic solid, 'tile', or null. */
  ground: Solid | 'tile' | null = null;
  /** Solids hit from below this frame, best match first. */
  bumped: Solid[] = [];
  hitCeiling = false;
  wall = 0;
  /** Vertical speed just before landing this frame (for squash and pads). */
  landingSpeed = 0;
  justLanded = false;
  stepUp = false;
  /** Bodies that ignore one-way solids and the grid (bubbles, items emerging). */
  ghost = false;

  constructor(
    public x: number,
    public y: number,
    public w: number,
    public h: number,
  ) {}

  get cx(): number {
    return this.x + this.w / 2;
  }

  get bottom(): number {
    return this.y + this.h;
  }
}

export interface TileGrid {
  cols: number;
  rows: number;
  solidAt(col: number, row: number): boolean;
}

const EPS = 0.01;

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS;
}

export class PhysicsWorld {
  solids: Solid[] = [];

  constructor(public grid: TileGrid) {}

  addSolid(r: Rect, opts: Partial<Solid> = {}): Solid {
    const s: Solid = { ...r, active: true, dx: 0, dy: 0, ...opts };
    this.solids.push(s);
    return s;
  }

  removeSolid(s: Solid): void {
    s.active = false;
    const i = this.solids.indexOf(s);
    if (i >= 0) this.solids.splice(i, 1);
  }

  /** Everything solid overlapping `r`. One-way solids are included only when asked. */
  blockers(r: Rect, includeOneWay = false): Rect[] {
    const out: Rect[] = [];
    const c0 = Math.floor((r.x + EPS) / U);
    const c1 = Math.floor((r.x + r.w - EPS) / U);
    const r0 = Math.floor((r.y + EPS) / U);
    const r1 = Math.floor((r.y + r.h - EPS) / U);
    for (let c = c0; c <= c1; c++) {
      for (let row = r0; row <= r1; row++) {
        if (this.grid.solidAt(c, row)) out.push({ x: c * U, y: row * U, w: U, h: U });
      }
    }
    for (const s of this.solids) {
      if (!s.active || (s.oneWay && !includeOneWay)) continue;
      if (overlaps(r, s)) out.push(s);
    }
    return out;
  }

  /** True if a box at this spot would not overlap anything solid (used to stand up / grow). */
  isFree(r: Rect): boolean {
    return this.blockers(r).length === 0;
  }

  move(b: Body, dt: number): void {
    b.wall = 0;
    b.hitCeiling = false;
    b.bumped = [];
    b.justLanded = false;
    const wasOnGround = b.onGround;
    this.moveX(b, b.vx * dt);
    const vyBefore = b.vy;
    this.moveY(b, b.vy * dt);
    if (b.onGround && !wasOnGround) {
      b.justLanded = true;
      b.landingSpeed = vyBefore;
    }
  }

  moveX(b: Body, dx: number): void {
    if (dx === 0 || b.ghost) {
      b.x += dx;
      return;
    }
    b.x += dx;
    const hits = this.blockers(b);
    if (!hits.length) return;
    // Step up small ledges (raised pads) when walking.
    if (b.stepUp && b.onGround) {
      const top = Math.min(...hits.map((h) => h.y));
      if (top >= b.bottom - PHYS.stepUp * U - EPS) {
        const raised = { x: b.x, y: top - b.h, w: b.w, h: b.h };
        if (this.isFree(raised)) {
          b.y = raised.y;
          return;
        }
      }
    }
    if (dx > 0) b.x = Math.min(...hits.map((h) => h.x)) - b.w;
    else b.x = Math.max(...hits.map((h) => h.x + h.w));
    b.wall = Math.sign(dx);
    b.vx = 0;
  }

  moveY(b: Body, dy: number): void {
    const prevBottom = b.bottom;
    const prevTop = b.y;
    b.y += dy;
    if (b.ghost) {
      b.onGround = false;
      b.ground = null;
      return;
    }
    if (dy >= 0) {
      const hits = this.blockers(b, true).filter((h) => {
        const s = h as Solid;
        if (s.oneWay) return prevBottom <= s.y + Math.abs(s.dy) + 2;
        return h.y >= prevBottom - 4;
      });
      if (hits.length) {
        const top = Math.min(...hits.map((h) => h.y));
        b.y = top - b.h;
        b.vy = 0;
        b.onGround = true;
        const solid = hits.find((h) => 'active' in h && Math.abs(h.y - top) < 1) as Solid | undefined;
        b.ground = solid ?? 'tile';
        return;
      }
      b.onGround = false;
      b.ground = null;
      return;
    }
    b.onGround = false;
    b.ground = null;
    const hits = this.blockers(b).filter((h) => h.y + h.h <= prevTop + 4);
    if (hits.length) {
      b.y = Math.max(...hits.map((h) => h.y + h.h));
      b.vy = 0;
      b.hitCeiling = true;
      const cx = b.cx;
      b.bumped = (hits.filter((h) => 'active' in h) as Solid[]).sort(
        (p, q) => Math.abs(p.x + p.w / 2 - cx) - Math.abs(q.x + q.w / 2 - cx),
      );
    }
  }

  /** Move solids that have velocity and carry anything standing on them. */
  carry(bodies: Body[]): void {
    for (const s of this.solids) {
      if (!s.active || (s.dx === 0 && s.dy === 0)) continue;
      for (const b of bodies) {
        if (b.ground !== s) continue;
        if (s.dx) this.moveX(b, s.dx);
        b.y = s.y - b.h;
      }
    }
  }
}
