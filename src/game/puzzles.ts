/**
 * Puzzles and markers (PRD 4.3 and 7): pads/springs, number gates and locked doors, keys,
 * number bridges and switch bridges, balance scales, lifts, checkpoint, flagpole and castle.
 * Which variant appears depends on the hero: the Numberblock (and co-op) get the number version,
 * Mario gets keys, springs and switches.
 */

import Phaser from 'phaser';
import { FONT, PX, RAINBOW, U, NUMBER_COLORS } from '../config';
import { hex } from '../art/pixel';
import type { Solid } from '../world/physics';
import type { GameScene } from '../scenes/GameScene';
import type { Block } from './entities';

const textStyle = (size: number, color = '#ffffff') => ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color });

// ------------------------------------------------------------------ Pads and springs

export class Pad {
  readonly solid: Solid | null;
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly rect: { x: number; y: number; w: number; h: number };

  constructor(
    private game: GameScene,
    col: number,
    row: number,
    /** +1, -1, or 0 for a plain spring. */
    readonly delta: number,
    /** Flush pads (underwater) sit level with the floor and only trigger when you land on them. */
    readonly flush: boolean,
    /** Mario sees springs instead of number pads. */
    readonly asSpring: boolean,
  ) {
    const bottom = (row + 1) * U;
    const h = 7 * PX;
    if (flush) {
      this.solid = null;
      this.rect = { x: col * U, y: bottom - 2, w: U, h: 2 };
      const frameName = asSpring ? 'spring' : delta > 0 ? 'pad+flat' : 'pad-flat';
      this.sprite = game.add.sprite(col * U, bottom + h - 8, 'items', frameName).setOrigin(0, 1).setScale(PX).setDepth(11);
    } else {
      this.rect = { x: col * U + 4, y: bottom - h, w: U - 8, h };
      this.solid = game.world.addSolid(this.rect, { owner: this });
      const frameName = asSpring ? 'spring' : delta > 0 ? 'pad+' : 'pad-';
      this.sprite = game.add.sprite(col * U, bottom, 'items', frameName).setOrigin(0, 1).setScale(PX).setDepth(11);
    }
  }

  press(): void {
    const s = this.sprite;
    if (this.asSpring) {
      s.setFrame('springDown');
      this.game.time.delayedCall(150, () => s.setFrame('spring'));
    } else {
      this.game.tweens.add({ targets: s, scaleY: PX * 0.6, duration: 70, yoyo: true });
    }
  }
}

// ------------------------------------------------------------------ Gates and locked doors

export type GateStyle = 'number' | 'locked' | 'scale';

export class Gate {
  readonly solid: Solid;
  open = false;
  readonly parts: Phaser.GameObjects.GameObject[] = [];
  readonly col: number;
  private bars: Phaser.GameObjects.TileSprite;
  private plaque: Phaser.GameObjects.Container | null = null;
  private door: Phaser.GameObjects.Container | null = null;
  /** Failed tries without a key (spare key after 3). */
  fails = 0;
  hintCooldown = 0;

  constructor(
    private game: GameScene,
    col: number,
    bottomRow: number,
    readonly n: number,
    readonly style: GateStyle,
  ) {
    this.col = col;
    // Find the ceiling above (or the top of the level).
    let top = bottomRow;
    while (top > 0 && !game.solidTile(col, top - 1)) top--;
    const y = top * U;
    const h = (bottomRow + 1) * U - y;
    this.solid = game.world.addSolid({ x: col * U + 8, y, w: U - 16, h }, { owner: this });
    const tex = style === 'locked' ? 'wall' : 'bars';
    this.bars = game.add.tileSprite(col * U, y, 16, h / PX, 'items', tex).setOrigin(0).setScale(PX).setDepth(14);
    this.parts.push(this.bars);
    const bottom = (bottomRow + 1) * U;
    if (style === 'locked') {
      const c = game.add.container(col * U, bottom).setDepth(15);
      c.add(game.add.image(0, -2 * U, 'items', 'doorTop').setOrigin(0).setScale(PX));
      c.add(game.add.image(0, -U, 'items', 'doorBottom').setOrigin(0).setScale(PX));
      this.door = c;
      this.parts.push(c);
    } else {
      const c = game.add.container(col * U + U / 2, bottom - 1.7 * U).setDepth(16);
      const board = game.add.rectangle(0, 0, U * 1.1, U * 0.9, 0x8a5020).setStrokeStyle(6, 0x4a2a10);
      c.add(board);
      if (style === 'number') {
        c.add(game.add.text(0, 2, String(n), textStyle(54)).setOrigin(0.5).setStroke('#4a2a10', 6));
      } else {
        // Scale gate: a little balance icon.
        const g = game.add.graphics();
        g.lineStyle(6, 0xffffff);
        g.lineBetween(-24, -8, 24, -8);
        g.lineBetween(0, -18, 0, 20);
        g.lineBetween(-24, -8, -30, 8);
        g.lineBetween(-24, -8, -18, 8);
        g.lineBetween(24, -8, 18, 8);
        g.lineBetween(24, -8, 30, 8);
        g.lineBetween(-30, 8, -18, 8);
        g.lineBetween(18, 8, 30, 8);
        c.add(g);
      }
      this.plaque = c;
      this.parts.push(c);
    }
  }

  openUp(): void {
    if (this.open) return;
    this.open = true;
    this.game.world.removeSolid(this.solid);
    const rise = this.solid.h;
    this.game.tweens.add({ targets: this.bars, y: this.bars.y - rise, duration: 900, ease: 'Quad.easeIn', onComplete: () => this.bars.setVisible(false) });
    if (this.door) this.game.tweens.add({ targets: this.door, alpha: 0, duration: 500 });
    if (this.plaque) this.game.tweens.add({ targets: this.plaque, alpha: 0, y: this.plaque.y - U, duration: 600 });
  }
}

// ------------------------------------------------------------------ Keys

export class Key {
  readonly sprite: Phaser.GameObjects.Sprite;
  taken = false;
  private baseY: number;
  private t = Math.random() * 6;

  constructor(game: GameScene, x: number, y: number) {
    this.baseY = y;
    this.sprite = game.add.sprite(x, y, 'items', 'key').setScale(PX).setDepth(13);
  }

  get rect() {
    return { x: this.sprite.x - 0.35 * U, y: this.sprite.y - 0.45 * U, w: 0.7 * U, h: 0.9 * U };
  }

  update(dt: number): void {
    this.t += dt;
    this.sprite.y = this.baseY + Math.sin(this.t * 2.5) * 8;
  }
}

// ------------------------------------------------------------------ Bridges

export class Bridge {
  built = false;
  building = false;
  readonly pieces: { solid: Solid; img: Phaser.GameObjects.Image }[] = [];
  readonly signCol: number;
  readonly row: number;
  hintCooldown = 0;
  switches: Block[] = [];
  private lever: Phaser.GameObjects.Text | null = null;

  constructor(
    private game: GameScene,
    col: number,
    standRow: number,
    readonly n: number,
    /** Mario gets green/red switches and wooden planks instead of a number. */
    readonly withSwitches: boolean,
  ) {
    this.signCol = col;
    this.row = standRow + 1;
    const bottom = (standRow + 1) * U;
    const c = game.add.container(col * U + U / 2, bottom).setDepth(8);
    c.add(game.add.rectangle(0, -0.8 * U, 12, 1.6 * U, 0x6b3a1a).setOrigin(0.5, 0));
    c.add(game.add.rectangle(0, -1.7 * U, U * 1.2, U * 0.9, 0xc08040).setStrokeStyle(6, 0x6b3a1a));
    if (withSwitches) {
      this.lever = game.add.text(0, -1.7 * U, '←', textStyle(56, '#e8503a')).setOrigin(0.5).setStroke('#4a2a10', 6);
      c.add(this.lever);
    } else {
      c.add(game.add.text(0, -1.7 * U, String(n), textStyle(54)).setOrigin(0.5).setStroke('#4a2a10', 6));
      // Dashed outline of the bridge to come.
      const g = game.add.graphics().setDepth(7);
      g.lineStyle(4, 0xffffff, 0.5);
      for (let i = 0; i < n; i++) g.strokeRect((col + 1 + i) * U + 6, this.row * U + 6, U - 12, U - 12);
      this.outline = g;
    }
  }

  private outline: Phaser.GameObjects.Graphics | null = null;

  /** Gap columns are signCol+1 .. signCol+n. */
  coversCol(col: number): boolean {
    return col > this.signCol && col <= this.signCol + this.n;
  }

  build(from: { x: number; y: number } | null, onDone: () => void): void {
    if (this.built || this.building) return;
    this.building = true;
    this.outline?.destroy();
    for (let i = 0; i < this.n; i++) {
      this.game.time.delayedCall(i * 140, () => {
        const x = (this.signCol + 1 + i) * U;
        const y = this.row * U;
        const color = this.n === 7 ? RAINBOW[i % RAINBOW.length] : NUMBER_COLORS[this.n];
        const img = this.withSwitches
          ? this.game.add.image(x, y, 'items', 'plank').setOrigin(0).setScale(PX).setDepth(10)
          : this.game.add.image(x, y, 'nblock', hex(color)).setOrigin(0).setScale(U / 10).setDepth(10);
        if (from) {
          img.setPosition(from.x, from.y);
          this.game.tweens.add({ targets: img, x, y, duration: 260, ease: 'Quad.easeOut' });
        } else {
          img.setScale(img.scaleX, 0.1);
          this.game.tweens.add({ targets: img, scaleY: this.withSwitches ? PX : U / 10, duration: 160 });
        }
        const solid = this.game.world.addSolid({ x, y, w: U, h: U });
        this.pieces.push({ solid, img });
        this.game.playSfx('chime', i + 1);
        if (i === this.n - 1) {
          this.built = true;
          this.building = false;
          onDone();
        }
      });
    }
    this.lever?.setText('→').setColor('#2fb83a');
  }

  retract(): void {
    if (!this.built) return;
    this.built = false;
    this.lever?.setText('←').setColor('#e8503a');
    const pieces = [...this.pieces].reverse();
    this.pieces.length = 0;
    pieces.forEach((p, i) =>
      this.game.time.delayedCall(i * 100, () => {
        this.game.world.removeSolid(p.solid);
        this.game.tweens.add({ targets: p.img, scaleY: 0, duration: 120, onComplete: () => p.img.destroy() });
      }),
    );
  }
}

// ------------------------------------------------------------------ Balance scales

export class Scale {
  readonly pan: Solid;
  balanced = false;
  readonly gate: Gate;
  private beam: Phaser.GameObjects.Rectangle;
  private leftPan: Phaser.GameObjects.Container;
  private rightPan: Phaser.GameObjects.Rectangle;
  private tilt = -1;
  private tiltTarget = -1;
  private cx: number;
  private beamY: number;
  private panRest: number;
  hintCooldown = 0;

  constructor(
    game: GameScene,
    col: number,
    standRow: number,
    readonly n: number,
    gate: Gate,
  ) {
    this.gate = gate;
    this.cx = col * U + U / 2;
    const ground = (standRow + 1) * U;
    this.beamY = ground - 3.2 * U;
    this.panRest = this.beamY + 1.0 * U;
    // Post, beam, pans.
    game.add.rectangle(this.cx, ground, 18, ground - this.beamY, 0x8a6a3a).setOrigin(0.5, 1).setDepth(8);
    game.add.triangle(this.cx, ground, -40, 0, 40, 0, 0, -50, 0x6b4a20).setOrigin(0.5, 1).setDepth(8);
    this.beam = game.add.rectangle(this.cx, this.beamY, 6 * U, 14, 0xc89a4a).setStrokeStyle(4, 0x6b4a20).setDepth(9);
    const left = game.add.container(this.cx - 2.6 * U, this.panRest).setDepth(9);
    left.add(game.add.rectangle(0, 0, 2 * U, 16, 0xc89a4a).setStrokeStyle(4, 0x6b4a20));
    // N stones, stacked in rows of three.
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / 3);
      const k = i % 3;
      const inRow = Math.min(3, n - r * 3);
      const x = (k - (inRow - 1) / 2) * 0.55 * U;
      left.add(game.add.image(x, -8 - r * 0.4 * U, 'items', 'stone').setOrigin(0.5, 1).setScale(PX * 0.55));
    }
    left.add(game.add.text(0, -0.6 * U - Math.ceil(n / 3) * 0.4 * U, String(n), textStyle(44)).setOrigin(0.5, 1).setStroke('#1a1a2a', 6));
    this.leftPan = left;
    this.rightPan = game.add.rectangle(this.cx + 2.6 * U, this.panRest, 2 * U, 16, 0xc89a4a).setStrokeStyle(4, 0x6b4a20).setDepth(9);
    this.pan = game.world.addSolid({ x: this.cx + 1.6 * U, y: this.panRest - 8, w: 2 * U, h: 16 }, { oneWay: true, owner: this });
    this.apply(0);
  }

  /** -1 = left pan down (too light), 0 = level, 1 = right pan down (too heavy). */
  setTilt(t: number): void {
    this.tiltTarget = t;
  }

  update(dt: number): void {
    const before = this.tilt;
    this.tilt += Phaser.Math.Clamp(this.tiltTarget - this.tilt, -dt * 2.5, dt * 2.5);
    this.apply(this.tilt - before);
  }

  private apply(delta: number): void {
    const drop = 0.6 * U;
    const angle = this.tilt * 8;
    this.beam.setAngle(angle);
    this.leftPan.y = this.panRest - this.tilt * drop;
    this.rightPan.y = this.panRest + this.tilt * drop;
    const newY = this.rightPan.y - 8;
    this.pan.dy = newY - this.pan.y;
    this.pan.y = newY;
    void delta;
  }
}

// ------------------------------------------------------------------ Lifts

export class Lift {
  readonly solid: Solid;
  readonly sprite: Phaser.GameObjects.TileSprite;
  private t = 0;
  private x0: number;
  private y0: number;

  constructor(
    game: GameScene,
    col: number,
    row: number,
    readonly axis: 'x' | 'y',
    readonly range: number,
    w: number,
    readonly speed: number,
  ) {
    this.x0 = col * U;
    this.y0 = row * U;
    this.solid = game.world.addSolid({ x: this.x0, y: this.y0, w: w * U, h: U / 2 }, { oneWay: true, owner: this });
    this.sprite = game.add.tileSprite(this.x0, this.y0, w * 16, 8, 'items', 'lift').setOrigin(0).setScale(PX).setDepth(10);
  }

  update(dt: number): void {
    this.t += dt;
    // Smooth ping-pong between the start and start + range (or up by range for vertical lifts).
    const period = (2 * this.range) / this.speed;
    const p = (1 - Math.cos((this.t / period) * Math.PI * 2)) / 2;
    const nx = this.axis === 'x' ? this.x0 + p * this.range * U : this.x0;
    const ny = this.axis === 'y' ? this.y0 - p * this.range * U : this.y0;
    this.solid.dx = nx - this.solid.x;
    this.solid.dy = ny - this.solid.y;
    this.solid.x = nx;
    this.solid.y = ny;
    this.sprite.setPosition(nx, ny);
  }
}

// ------------------------------------------------------------------ Checkpoint, flagpole, castle

export class Checkpoint {
  passed = false;
  private flag: Phaser.GameObjects.Image;

  constructor(
    game: GameScene,
    readonly col: number,
    readonly row: number,
  ) {
    const x = col * U + U / 2;
    const bottom = (row + 1) * U;
    game.add.rectangle(x, bottom, 10, 2.4 * U, 0xe0e0e8).setOrigin(0.5, 1).setDepth(6);
    game.add.circle(x, bottom - 2.4 * U, 10, 0xffcc1a).setDepth(6);
    this.flag = game.add.image(x + 4, bottom - 2.3 * U, 'items', 'checkRed').setOrigin(0, 0).setScale(PX).setDepth(6);
  }

  pass(): void {
    this.passed = true;
    this.flag.setFrame('checkGreen');
  }
}

export class Flagpole {
  readonly x: number;
  readonly topY: number;
  readonly bottom: number;
  readonly flag: Phaser.GameObjects.Image;

  constructor(game: GameScene, col: number, row: number) {
    this.x = col * U + U / 2;
    this.bottom = (row + 1) * U;
    this.topY = this.bottom - 9 * U;
    game.add.tileSprite(this.x, this.topY, 2, (this.bottom - this.topY) / PX, 'decor', 'pole').setOrigin(0.5, 0).setScale(PX).setDepth(6);
    game.add.image(this.x, this.topY, 'decor', 'poleBall').setScale(PX).setDepth(6);
    game.add.rectangle(this.x, this.bottom, U, U, 0x2fb83a).setOrigin(0.5, 1).setStrokeStyle(6, 0x1a6a20).setDepth(6);
    this.flag = game.add.image(this.x - 4, this.topY + 20, 'decor', 'flag').setOrigin(1, 0).setScale(PX).setDepth(6);
  }
}

export class Castle {
  readonly doorX: number;
  readonly bottom: number;

  constructor(game: GameScene, col: number, row: number, style: string) {
    this.doorX = col * U + U / 2;
    this.bottom = (row + 1) * U;
    game.add.image(this.doorX, this.bottom, `castle-${style}`, 'back').setOrigin(0.5, 1).setScale(PX).setDepth(3);
    game.add.image(this.doorX, this.bottom, `castle-${style}`, 'front').setOrigin(0.5, 1).setScale(PX).setDepth(30);
  }
}
