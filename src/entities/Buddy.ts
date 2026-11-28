import Phaser from 'phaser';
import { BUDDY } from '../config';
import type { Device } from '../systems/input';

/**
 * A floating star friend for the littlest player (perfect for a toddler).
 * Flies anywhere on screen, cannot fall or fail, collects stars by touching them,
 * tickles Numblings, and every button makes sparkles and a happy sound.
 */
export class Buddy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  private blinkTimer = 2 + Math.random() * 2;
  private t = Math.random() * 10;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly slot: number,
    readonly device: Device,
  ) {
    super(scene, x, y, `buddy-${slot}`, 'open');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false);
    this.body.setCircle(18, 4, 4);
    this.setDepth(20 + slot);
  }

  /** Returns true when the player pressed something this frame (scene shows sparkles). */
  update(dt: number): boolean {
    const d = this.device;
    this.t += dt;
    this.body.velocity.set(d.cur.x * BUDDY.speed, d.cur.y * BUDDY.speed);
    this.setRotation(Math.sin(this.t * 2) * 0.15 + (d.cur.x * 0.25));

    this.blinkTimer -= dt;
    if (this.blinkTimer < 0) {
      this.setFrame('blink');
      if (this.blinkTimer < -0.15) {
        this.setFrame('open');
        this.blinkTimer = 2 + Math.random() * 3;
      }
    }

    const pressed = d.pressed('jump') || d.pressed('action') || d.pressed('back');
    if (pressed) {
      this.scene.tweens.add({ targets: this, scale: { from: 1.4, to: 1 }, duration: 250, ease: 'Back.Out' });
    }
    return pressed;
  }

  teleport(x: number, y: number): void {
    this.body.reset(x, y);
  }
}
