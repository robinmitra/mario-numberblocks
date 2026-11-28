import Phaser from 'phaser';
import { GAME_W, GAME_H } from '../config';

export interface Background {
  update(scrollX: number): void;
}

/** Sky, parallax hills and drifting clouds. Fixed to the camera; scrolls by itself. */
export function createBackground(scene: Phaser.Scene): Background {
  scene.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0).setDepth(-100);
  const far = scene.add.tileSprite(0, GAME_H - 260, GAME_W, 260, 'hills-far').setOrigin(0).setScrollFactor(0).setDepth(-90);
  const near = scene.add.tileSprite(0, GAME_H - 230, GAME_W, 260, 'hills-near').setOrigin(0).setScrollFactor(0).setDepth(-80);
  const clouds = [0, 1, 2, 3, 4].map((i) =>
    scene.add
      .image(i * 230 + Math.random() * 80, 40 + Math.random() * 110, 'cloud')
      .setScrollFactor(0)
      .setDepth(-95)
      .setScale(0.7 + Math.random() * 0.6),
  );
  let drift = 0;
  return {
    update(scrollX: number) {
      drift += 0.15;
      far.tilePositionX = scrollX * 0.15;
      near.tilePositionX = scrollX * 0.35;
      for (const c of clouds) {
        const span = GAME_W + 200;
        const base = c.getData('base') ?? c.x;
        c.setData('base', base);
        c.x = ((((base - scrollX * 0.08 - drift * (0.3 + c.scale * 0.2)) % span) + span) % span) - 100;
      }
    },
  };
}
