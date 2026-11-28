import Phaser from 'phaser';
import { CUBE, numblingSize } from '../systems/textures';

/** A friendly number creature made of `value` stacked cubes. Jump on it to split it in two. */
export class Numbling extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  dir: number;
  speed: number;
  /** Seconds during which it cannot be stomped (just after spawning from a split). */
  invulnerable = 0;
  tickleCooldown = 0;
  dead = false;
  private blinkTimer = 1 + Math.random() * 3;
  private t = Math.random() * 10;

  constructor(
    scene: Phaser.Scene,
    x: number,
    bottomY: number,
    readonly value: number,
    dir = -1,
  ) {
    super(scene, x, bottomY, `numbling-${value}`, 'open');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    const { h } = numblingSize(value);
    this.body.setSize(CUBE - 2, h - 2, false).setOffset(4, 2);
    this.dir = dir;
    // Bigger numbers plod a little slower.
    this.speed = 55 - value * 3;
    this.setDepth(5);
  }

  update(dt: number, layer: Phaser.Tilemaps.TilemapLayer): void {
    if (this.dead) return;
    this.t += dt;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.tickleCooldown = Math.max(0, this.tickleCooldown - dt);

    const b = this.body;
    const onFloor = b.blocked.down;
    if (b.blocked.left) this.dir = 1;
    else if (b.blocked.right) this.dir = -1;
    else if (onFloor) {
      // Turn around at ledges so nobody falls off.
      const aheadX = this.x + this.dir * (CUBE / 2 + 4);
      if (!layer.hasTileAtWorldXY(aheadX, b.bottom + 4)) this.dir *= -1;
    }
    if (onFloor) b.velocity.x = this.dir * this.speed;

    // Little waddle.
    this.setScale(1 + Math.sin(this.t * 10) * 0.03, 1 - Math.sin(this.t * 10) * 0.03);

    this.blinkTimer -= dt;
    if (this.blinkTimer < 0) {
      this.setFrame('blink');
      if (this.blinkTimer < -0.15) {
        this.setFrame('open');
        this.blinkTimer = 2 + Math.random() * 3;
      }
    }
  }

  /** Happy hop when tickled by a Buddy or bumped. */
  hop(): void {
    if (this.body.blocked.down) this.body.velocity.y = -280;
  }
}
