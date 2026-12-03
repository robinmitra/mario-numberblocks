/**
 * Enemies (PRD 8), blocks, coins, power-ups and fireballs (PRD 7).
 */

import Phaser from 'phaser';
import { ENEMY_BASE_SPEED, PHYS, PX, U } from '../config';
import { Body, type Solid } from '../world/physics';
import type { GameScene } from '../scenes/GameScene';
import type { ItemKind } from '../level/builder';

// ------------------------------------------------------------------ Enemies

export class Enemy {
  readonly body: Body;
  readonly sprite: Phaser.GameObjects.Sprite;
  dir = -1;
  active = false;
  dead = false;
  private t = Math.random();

  constructor(
    private game: GameScene,
    readonly kind: 'walker' | 'spiky',
    x: number,
    bottom: number,
  ) {
    const w = 0.8 * U;
    const h = 0.8 * U;
    this.body = new Body(x - w / 2, bottom - h, w, h);
    this.sprite = game.add.sprite(x, bottom, 'enemies', `${this.look}-a`).setOrigin(0.5, 1).setScale(PX).setDepth(15);
  }

  get look(): string {
    if (this.game.water) return this.kind === 'walker' ? 'crab' : 'urchin';
    return this.kind;
  }

  update(dt: number): void {
    if (this.dead) return;
    const cam = this.game.cameras.main;
    if (!this.active) {
      if (this.body.x < cam.scrollX + cam.width + 2 * U) this.active = true;
      else return;
    }
    this.t += dt;
    const b = this.body;
    b.vx = this.dir * ENEMY_BASE_SPEED * this.game.diff.enemySpeed * U;
    const g = PHYS.gravity * U * (this.game.water ? PHYS.water.gravity : 1);
    b.vy = Math.min(b.vy + g * dt, PHYS.maxFall * U);
    this.game.world.move(b, dt);
    if (b.wall) this.dir = -b.wall;
    this.sprite.setPosition(b.cx, b.bottom);
    this.sprite.setFrame(`${this.look}-${Math.floor(this.t * 4) % 2 ? 'a' : 'b'}`);
    this.sprite.setFlipX(this.dir > 0);
    if (b.y > this.game.levelHeight + 2 * U) this.remove();
  }

  /** Squashed by a stomp. */
  squash(): void {
    this.dead = true;
    this.sprite.setFrame(`${this.look}-flat`);
    this.game.tweens.add({ targets: this.sprite, alpha: 0, delay: 400, duration: 200, onComplete: () => this.sprite.destroy() });
  }

  /** Knocked away by a fireball, a star or a bumped block. */
  knock(dir: number): void {
    this.dead = true;
    this.sprite.setFlipY(true);
    this.game.tweens.add({
      targets: this.sprite,
      x: this.sprite.x + dir * 3 * U,
      y: this.sprite.y - 2 * U,
      duration: 300,
      ease: 'Quad.easeOut',
      onComplete: () =>
        this.game.tweens.add({
          targets: this.sprite,
          y: this.game.levelHeight + 2 * U,
          duration: 700,
          ease: 'Quad.easeIn',
          onComplete: () => this.sprite.destroy(),
        }),
    });
  }

  remove(): void {
    this.dead = true;
    this.sprite.destroy();
  }
}

// ------------------------------------------------------------------ Blocks

export type BlockKind = 'q' | 'brick' | 'switchGreen' | 'switchRed';

export class Block {
  readonly solid: Solid;
  readonly sprite: Phaser.GameObjects.Sprite;
  used = false;
  private bumping = false;
  onBump: (() => void) | null = null;

  constructor(
    private game: GameScene,
    readonly kind: BlockKind,
    col: number,
    row: number,
    readonly item: ItemKind | null = null,
  ) {
    this.solid = game.world.addSolid({ x: col * U, y: row * U, w: U, h: U }, { owner: this });
    const frameName = kind === 'q' ? 'q0' : kind;
    this.sprite = game.add.sprite(col * U, row * U, 'items', frameName).setOrigin(0).setScale(PX).setDepth(10);
  }

  update(time: number): void {
    if (this.kind === 'q' && !this.used) this.sprite.setFrame(`q${[0, 1, 2, 1][Math.floor(time * 4) % 4]}`);
  }

  bumpAnim(): void {
    if (this.bumping) return;
    this.bumping = true;
    this.game.tweens.add({
      targets: this.sprite,
      y: this.solid.y - 14,
      duration: 80,
      yoyo: true,
      onComplete: () => {
        this.bumping = false;
        this.sprite.y = this.solid.y;
      },
    });
  }

  markUsed(): void {
    this.used = true;
    this.sprite.setFrame('qused');
  }

  breakApart(): void {
    this.game.world.removeSolid(this.solid);
    const cx = this.solid.x + U / 2;
    const cy = this.solid.y + U / 2;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 0], [1, 0]]) {
      const bit = this.game.add.image(cx, cy, 'items', 'bit').setScale(PX).setDepth(25);
      this.game.tweens.add({ targets: bit, x: cx + dx * 2 * U, duration: 700 });
      this.game.tweens.add({ targets: bit, y: cy + (dy < 0 ? -1.5 : -0.5) * U, duration: 250, ease: 'Quad.easeOut', yoyo: false,
        onComplete: () => this.game.tweens.add({ targets: bit, y: cy + 6 * U, duration: 500, ease: 'Quad.easeIn', onComplete: () => bit.destroy() }) });
      this.game.tweens.add({ targets: bit, angle: dx * 360, duration: 700 });
    }
    this.sprite.destroy();
  }
}

// ------------------------------------------------------------------ Coins

export class Coin {
  readonly sprite: Phaser.GameObjects.Sprite;
  taken = false;

  constructor(game: GameScene, col: number, row: number) {
    this.sprite = game.add.sprite(col * U + U / 2, row * U + U / 2, 'items', 'coin0').setScale(PX).setDepth(12);
  }

  get rect() {
    return { x: this.sprite.x - 0.3 * U, y: this.sprite.y - 0.4 * U, w: 0.6 * U, h: 0.8 * U };
  }

  update(time: number): void {
    this.sprite.setFrame(`coin${Math.floor(time * 6) % 4}`);
  }
}

// ------------------------------------------------------------------ Power-ups and pickups

export type PowerKind = 'mushroom' | 'flower' | 'star' | 'clock' | '+1' | '+2' | 'x2';

const POWER_FRAME: Record<PowerKind, string> = {
  mushroom: 'mushroom',
  flower: 'flower0',
  star: 'star0',
  clock: 'clock',
  '+1': 'pick+1',
  '+2': 'pick+2',
  x2: 'pickx2',
};

export class PowerItem {
  readonly body: Body;
  readonly sprite: Phaser.GameObjects.Sprite;
  emerging = true;
  taken = false;
  private t = 0;
  private baseY: number;

  constructor(
    private game: GameScene,
    readonly kind: PowerKind,
    cx: number,
    bottom: number,
    fromBlock: boolean,
  ) {
    this.body = new Body(cx - 0.4 * U, bottom - 0.8 * U, 0.8 * U, 0.8 * U);
    this.baseY = this.body.y;
    this.sprite = game.add.sprite(cx, bottom, 'items', POWER_FRAME[kind]).setOrigin(0.5, 1).setScale(PX).setDepth(fromBlock ? 9 : 12);
    if (fromBlock) {
      this.sprite.y = bottom + U;
      game.tweens.add({
        targets: this.sprite,
        y: bottom,
        duration: 500,
        onComplete: () => {
          this.emerging = false;
          this.sprite.setDepth(12);
          if (kind === 'mushroom') this.body.vx = 2.5 * U;
          if (kind === 'star') {
            this.body.vx = 3 * U;
            this.body.vy = -8 * U;
          }
        },
      });
    } else this.emerging = false;
  }

  get moves(): boolean {
    return this.kind === 'mushroom' || this.kind === 'star';
  }

  update(dt: number): void {
    if (this.taken) return;
    this.t += dt;
    if (this.kind === 'flower') this.sprite.setFrame(Math.floor(this.t * 6) % 2 ? 'flower0' : 'flower1');
    if (this.kind === 'star') this.sprite.setFrame(Math.floor(this.t * 8) % 2 ? 'star0' : 'star1');
    if (this.emerging) return;
    const b = this.body;
    if (this.moves) {
      const g = PHYS.gravity * U * (this.game.water ? PHYS.water.gravity : 1) * (this.kind === 'star' ? 0.6 : 1);
      b.vy = Math.min(b.vy + g * dt, PHYS.maxFall * U);
      const vx = b.vx;
      this.game.world.move(b, dt);
      if (b.wall) b.vx = -vx;
      if (this.kind === 'star' && b.onGround) b.vy = -8 * U;
      this.sprite.setPosition(b.cx, b.bottom);
      if (b.y > this.game.levelHeight + U) this.remove();
    } else {
      // Gentle bob so pickups look alive.
      b.y = this.baseY + Math.sin(this.t * 3) * 4;
      this.sprite.setPosition(b.cx, b.bottom);
    }
  }

  remove(): void {
    this.taken = true;
    this.sprite.destroy();
  }
}

// ------------------------------------------------------------------ Fireballs

export class Fireball {
  readonly body: Body;
  readonly sprite: Phaser.GameObjects.Sprite;
  dead = false;
  private life: number = PHYS.fireball.life;
  private t = 0;

  constructor(
    private game: GameScene,
    readonly owner: { fireballs: number },
    x: number,
    y: number,
    dir: number,
  ) {
    this.body = new Body(x - 0.2 * U, y - 0.2 * U, 0.4 * U, 0.4 * U);
    this.body.vx = dir * PHYS.fireball.speed * U;
    this.body.vy = 2 * U;
    this.sprite = game.add.sprite(x, y, 'items', 'fireball0').setScale(PX).setDepth(18);
    owner.fireballs++;
  }

  update(dt: number): void {
    if (this.dead) return;
    this.t += dt;
    this.life -= dt;
    const b = this.body;
    b.vy = Math.min(b.vy + PHYS.gravity * U * (this.game.water ? PHYS.water.gravity : 1) * dt, PHYS.maxFall * U);
    this.game.world.move(b, dt);
    if (b.onGround) b.vy = -PHYS.fireball.bounce * U * (this.game.water ? 0.6 : 1);
    if (b.wall || this.life <= 0 || b.y > this.game.levelHeight) {
      this.pop();
      return;
    }
    this.sprite.setPosition(b.cx, b.y + b.h / 2).setFrame(Math.floor(this.t * 12) % 2 ? 'fireball0' : 'fireball1');
  }

  pop(): void {
    if (this.dead) return;
    this.dead = true;
    this.owner.fireballs--;
    const s = this.sprite;
    this.game.tweens.add({ targets: s, scale: PX * 1.6, alpha: 0, duration: 150, onComplete: () => s.destroy() });
  }
}
