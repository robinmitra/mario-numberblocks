import Phaser from 'phaser';
import { HERO } from '../config';
import type { Device } from '../systems/input';
import { sfx } from '../systems/sfx';

/** A platforming player. Jumps on Numblings to split them into smaller numbers. */
export class Hero extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  private coyote = 0;
  private jumpBuffer = 0;
  private jumpCut = false;
  /** Seconds of reduced control after bumping into something. */
  knockback = 0;
  /** Seconds of flashing after a respawn / bubble (cannot be bumped). */
  invulnerable = 0;
  /** Time spent pushing against the screen edge (used to bubble a stuck partner). */
  edgePush = 0;
  lastSafe: { x: number; y: number };

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly slot: number,
    readonly device: Device,
  ) {
    super(scene, x, y, `hero-${slot}`, 'idle');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.body.setSize(18, 38, false).setOffset(7, 6);
    this.body.setMaxVelocityY(900);
    this.setDepth(10 + slot);
    this.lastSafe = { x, y };
  }

  get onFloor(): boolean {
    return this.body.blocked.down || this.body.touching.down;
  }

  update(dt: number): void {
    const d = this.device;
    const v = this.body.velocity;
    const onFloor = this.onFloor;

    // Horizontal: ease towards the target speed (snappy on the ground, floatier in the air).
    const target = d.cur.x * HERO.maxSpeed;
    const control = this.knockback > 0 ? 2 : onFloor ? 16 : 8;
    v.x += (target - v.x) * Math.min(1, control * dt);
    if (d.cur.x === 0 && Math.abs(v.x) < 8) v.x = 0;

    // Forgiving jump: coyote time + input buffering.
    this.coyote = onFloor ? HERO.coyoteTime : this.coyote - dt;
    this.jumpBuffer = d.pressed('jump') ? HERO.jumpBuffer : this.jumpBuffer - dt;
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      v.y = -HERO.jumpVelocity;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.jumpCut = false;
      sfx.jump();
    }
    // Let go early for a small hop.
    if (!d.held('jump') && v.y < -250 && !this.jumpCut) {
      v.y *= 0.5;
      this.jumpCut = true;
    }

    this.knockback = Math.max(0, this.knockback - dt);
    if (this.invulnerable > 0) {
      this.invulnerable -= dt;
      this.setAlpha(Math.floor(this.invulnerable * 12) % 2 === 0 ? 1 : 0.4);
      if (this.invulnerable <= 0) this.setAlpha(1);
    }

    // Facing + animation.
    if (d.cur.x < 0) this.setFlipX(true);
    else if (d.cur.x > 0) this.setFlipX(false);

    if (!onFloor) {
      this.anims.stop();
      this.setFrame('jump');
    } else if (Math.abs(v.x) > 20) {
      this.anims.play(`hero-${this.slot}-walk`, true);
    } else {
      this.anims.stop();
      this.setFrame('idle');
    }
  }

  /** Bounce up after landing on a Numbling. Holding jump bounces higher. */
  stompBounce(): void {
    const held = this.device.held('jump');
    this.body.velocity.y = -(held ? HERO.stompBounceHeld : HERO.stompBounce);
    this.jumpCut = !held;
    this.coyote = 0;
  }

  /** Gentle push away from a Numbling we walked into. Nobody gets hurt in this game. */
  bump(dir: number): void {
    this.body.velocity.x = dir * 300;
    this.body.velocity.y = Math.min(this.body.velocity.y, -220);
    this.knockback = 0.3;
  }

  /** Move instantly (keeps the body and sprite in sync). */
  teleport(x: number, y: number): void {
    this.body.reset(x, y);
    this.invulnerable = 1;
    this.knockback = 0;
  }
}
