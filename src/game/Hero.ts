/**
 * The player motor (PRD 6) plus the two bodies: Mario (small / big / fire) and the Numberblock
 * (1-10 blocks, lie flat, squash-and-stretch). Each player is an instance, so co-op is simply a
 * second Hero with its own controller.
 */

import Phaser from 'phaser';
import { BLOCK, COOP, FONT, PHYS, PLUMBER_BOX, PX, U, numberTextColor } from '../config';
import { Body } from '../world/physics';
import { Controller } from '../systems/input';
import { bodySize } from '../heroes/numberLayout';
import type { HeroKind } from '../systems/save';
import type { GameScene } from '../scenes/GameScene';

export type Power = 'small' | 'big' | 'fire';
export type HeroState = 'play' | 'bubble' | 'flag' | 'walk' | 'inside';

export interface HeroCarry {
  kind: HeroKind;
  power: Power;
  n: number;
  fire: boolean;
}

export const freshCarry = (kind: HeroKind): HeroCarry => ({ kind, power: 'small', n: 1, fire: false });

const approach = (v: number, target: number, step: number) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

export class Hero {
  readonly kind: HeroKind;
  readonly body: Body;
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly label: Phaser.GameObjects.Text | null = null;
  readonly flame: Phaser.GameObjects.Image | null = null;
  readonly bubble: Phaser.GameObjects.Arc;
  state: HeroState = 'play';
  facing = 1;
  power: Power = 'small';
  n = 1;
  flat = false;
  numberFire = false;
  safeT = 0;
  starT = 0;
  fireballs = 0;
  /** Bottom-centre of the last solid ground stood on (not lifts). */
  lastSafe = { x: 0, bottom: 0 };
  prevBottom = 0;
  prevGround: unknown = null;
  /** Seconds spent off the left of the screen (co-op catch-up). */
  offscreenT = 0;
  headBumpTipShown = false;

  private coyote = 0;
  private buffer = 0;
  private walkT = 0;
  private blinkT = 2;
  private squash = 1;
  private squashV = 0;
  private time = 0;

  constructor(
    private game: GameScene,
    carry: HeroCarry,
    x: number,
    bottom: number,
    readonly ctrl: Controller,
    /** 0 = player 1. */
    readonly slot: number,
  ) {
    this.kind = carry.kind;
    this.power = carry.power;
    this.n = carry.n;
    this.numberFire = carry.fire;
    const size = this.boxSize();
    this.body = new Body(x - size.w / 2, bottom - size.h, size.w, size.h);
    this.body.stepUp = true;
    this.lastSafe = { x, bottom };
    this.sprite = game.add.sprite(x, bottom, this.textureKey(), this.frameName()).setOrigin(0.5, 1).setScale(PX).setDepth(20);
    this.bubble = game.add.circle(x, bottom, U, 0xbfe8ff, 0.35).setStrokeStyle(6, 0xffffff, 0.8).setDepth(21).setVisible(false);
    if (this.kind === 'number') {
      this.label = game.add
        .text(x, bottom, String(this.n), { fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: numberTextColor(this.n) })
        .setOrigin(0.5, 1)
        .setStroke(this.n === 10 ? '#e8312a' : '#1a1a2a', 8)
        .setDepth(22);
      this.flame = game.add.image(x, bottom, 'items', 'fireball0').setScale(PX * 0.7).setDepth(22).setVisible(false);
    }
  }

  get speedMult(): number {
    return this.game.mode === 'coop' && this.kind === 'number' ? COOP.numberSpeed : 1;
  }

  get jumpMult(): number {
    let m = this.game.diff.jumpBoost;
    if (this.game.mode === 'coop') m *= this.kind === 'plumber' ? COOP.plumberJump : COOP.numberJump;
    return m;
  }

  get hasFire(): boolean {
    return this.kind === 'plumber' ? this.power === 'fire' : this.numberFire;
  }

  get isBig(): boolean {
    return this.kind === 'plumber' ? this.power !== 'small' : this.n >= 4;
  }

  carry(): HeroCarry {
    return { kind: this.kind, power: this.power, n: this.n, fire: this.numberFire };
  }

  boxSize(): { w: number; h: number } {
    if (this.kind === 'plumber') {
      const b = this.power === 'small' ? PLUMBER_BOX.small : PLUMBER_BOX.big;
      return { w: b.w * U, h: b.h * U };
    }
    return bodySize(this.n, this.flat);
  }

  textureKey(): string {
    return this.kind === 'plumber' ? 'mario' : `nb-${this.n}-${this.flat ? 'f' : 's'}`;
  }

  frameName(pose = 'stand'): string {
    if (this.kind === 'plumber') {
      const size = this.power === 'small' ? 'small' : 'big';
      const pal = this.power === 'fire' ? 'fire' : 'normal';
      return `${size}-${pal}-${pose}`;
    }
    return this.blinkT < 0.12 ? 'blink' : 'open';
  }

  /**
   * Change the body shape, keeping the feet in place. Tries small nudges left/right if the new
   * shape would overlap a wall. Returns false if there is no room (e.g. standing up under a ledge).
   */
  reshape(force: boolean): boolean {
    const size = this.boxSize();
    const b = this.body;
    const cx = b.cx;
    const bottom = b.bottom;
    for (const dx of [0, 8, -8, 16, -16, 24, -24, 32, -32, 48, -48]) {
      const r = { x: cx - size.w / 2 + dx, y: bottom - size.h, w: size.w, h: size.h };
      if (this.game.world.isFree(r)) {
        Object.assign(b, r);
        return true;
      }
    }
    if (force) {
      Object.assign(b, { x: cx - size.w / 2, y: bottom - size.h, w: size.w, h: size.h });
      return true;
    }
    return false;
  }

  /** Set the Numberblock's number and reshape; lies flat automatically if there's no headroom. */
  setNumber(n: number): void {
    this.n = Math.max(1, Math.min(BLOCK.max, n));
    if (!this.reshape(false)) {
      this.flat = true;
      this.reshape(true);
    }
    this.squashV += 3;
    this.refreshLook();
  }

  setPower(p: Power): void {
    this.power = p;
    this.reshape(true);
    this.refreshLook();
  }

  refreshLook(): void {
    this.sprite.setTexture(this.textureKey(), this.frameName());
    if (this.label) {
      this.label.setText(String(this.n)).setColor(numberTextColor(this.n)).setStroke(this.n === 10 ? '#e8312a' : '#1a1a2a', 8);
    }
  }

  update(dt: number): void {
    this.ctrl.update();
    this.time += dt;
    this.safeT = Math.max(0, this.safeT - dt);
    this.starT = Math.max(0, this.starT - dt);
    this.blinkT -= dt;
    if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 2.5;

    if (this.state === 'play') this.motor(dt);
    this.updateLook(dt);
  }

  private motor(dt: number): void {
    const c = this.ctrl;
    const b = this.body;
    const water = this.game.water;
    const g = PHYS.gravity * U;

    // Lie flat (Numberblock only). Standing back up needs room above.
    if (this.kind === 'number') {
      const wantFlat = c.held('down');
      if (wantFlat && !this.flat && this.n > 1) {
        this.flat = true;
        if (!this.reshape(false)) this.flat = false;
        else this.refreshLook();
      } else if (!wantFlat && this.flat) {
        this.flat = false;
        if (this.reshape(false)) this.refreshLook();
        else this.flat = true;
      }
    }

    const x = Math.abs(c.cur.x) < 0.2 ? 0 : c.cur.x;
    if (x !== 0) this.facing = x > 0 ? 1 : -1;
    const target = x * PHYS.runSpeed * U * this.speedMult;
    const accel = b.onGround ? (x !== 0 ? PHYS.accelGround : PHYS.accelStop) : PHYS.accelAir;
    b.vx = approach(b.vx, target, accel * U * dt);

    if (c.pressed('jump')) this.buffer = PHYS.jumpBuffer;
    else this.buffer = Math.max(0, this.buffer - dt);
    this.coyote = b.onGround ? PHYS.coyote : Math.max(0, this.coyote - dt);

    let grav = g;
    if (water) {
      grav *= PHYS.water.gravity;
      if (c.pressed('jump')) {
        b.vy = -PHYS.water.stroke * U;
        this.squashV += 2;
        this.game.playSfx('swim');
      }
    } else {
      if (this.buffer > 0 && this.coyote > 0) {
        b.vy = -Math.sqrt(2 * PHYS.gravity * PHYS.jumpHeight * this.jumpMult) * U;
        this.buffer = 0;
        this.coyote = 0;
        this.squashV += 4;
        this.game.playSfx('jump');
      }
      if (b.vy < 0 && !c.held('jump')) grav *= PHYS.shortHopGravity;
    }
    b.vy = Math.min(b.vy + grav * dt, (water ? PHYS.water.maxSink : PHYS.maxFall) * U);

    if (c.pressed('fire') && this.hasFire && this.fireballs < PHYS.fireball.max) this.game.spawnFireball(this);

    this.prevBottom = b.bottom;
    this.prevGround = b.ground;
    const wasGround = b.onGround;
    this.game.world.move(b, dt);

    if (b.justLanded && !wasGround) {
      this.squashV -= Math.min(5, Math.max(1, b.landingSpeed / U / 4));
    }
    // Head bump tip for tall numbers (once).
    if (b.hitCeiling && this.kind === 'number' && this.n >= 6 && !this.flat && !this.headBumpTipShown) {
      this.headBumpTipShown = true;
      this.game.tip('Too tall? Press Down to lie flat and squeeze through!');
    }
    if (b.onGround && (b.ground === 'tile' || (b.ground && !(b.ground as { dx?: number }).dx && !(b.ground as { dy?: number }).dy))) {
      this.lastSafe = { x: b.cx, bottom: b.bottom };
    }
  }

  private updateLook(dt: number): void {
    const b = this.body;
    const s = this.sprite;
    // Squash and stretch spring with gentle idle breathing.
    const breathe = this.kind === 'number' && this.state === 'play' ? Math.sin(this.time * 3) * 0.02 : 0;
    this.squashV += (1 + breathe - this.squash) * 260 * dt - this.squashV * 14 * dt;
    this.squash = Phaser.Math.Clamp(this.squash + this.squashV * dt, 0.7, 1.35);

    const moving = Math.abs(b.vx) > 20 && b.onGround;
    if (moving) this.walkT += (Math.abs(b.vx) / U) * dt;

    let pose = 'stand';
    if (!b.onGround && this.state !== 'flag') pose = 'jump';
    else if (moving || this.state === 'walk') pose = Math.floor(this.walkT * 2.2) % 2 === 0 ? 'walk1' : 'walk2';
    if (this.kind === 'plumber') s.setFrame(this.frameName(pose));
    else s.setFrame(this.frameName());

    s.setFlipX(this.facing < 0);
    const sx = this.kind === 'number' ? 1 / Math.sqrt(this.squash) : 1;
    const sy = this.kind === 'number' ? this.squash : 1;
    s.setScale(PX * sx, PX * sy);
    s.x = b.cx;
    s.y = b.bottom;
    // Pixel art stays upright (rotating it smears the pixels); a small hop sells the walk instead.
    if (moving && Math.floor(this.walkT * 4.4) % 2 === 0) s.y -= PX;

    // Flashing while safe after a hit; rainbow while a star is active.
    const flashOn = this.safeT > 0 && Math.floor(this.time * 12) % 2 === 0;
    s.setAlpha(this.state === 'inside' ? s.alpha : flashOn ? 0.3 : 1);
    if (this.starT > 0) {
      const colors = [0xff8080, 0xffff80, 0x80ff80, 0x80ffff, 0xff80ff];
      s.setTint(colors[Math.floor(this.time * 15) % colors.length]);
    } else s.clearTint();

    if (this.label) {
      const top = b.bottom - s.displayHeight * (this.kind === 'number' ? 1 : 1);
      this.label.setPosition(b.cx, top - 6).setVisible(this.state !== 'inside');
      this.flame!.setPosition(b.cx + this.label.width / 2 + 22, top - 30).setVisible(this.numberFire && this.state !== 'inside');
      this.flame!.setFrame(Math.floor(this.time * 8) % 2 ? 'fireball0' : 'fireball1');
    }
    this.bubble.setVisible(this.state === 'bubble');
    if (this.state === 'bubble') {
      this.bubble.setPosition(b.cx, b.y + b.h / 2).setRadius(Math.max(b.w, b.h) * 0.75 + 20);
    }
  }

  /** Bounce up after stomping an enemy. */
  stompBounce(): void {
    const held = this.ctrl.held('jump');
    this.body.vy = -(held ? 15 : 9) * U;
    this.squashV += 3;
  }

  launch(height: number): void {
    this.body.vy = -Math.sqrt(2 * PHYS.gravity * height) * U;
    this.body.onGround = false;
    this.squashV += 5;
  }

  destroy(): void {
    this.sprite.destroy();
    this.label?.destroy();
    this.flame?.destroy();
    this.bubble.destroy();
  }
}
