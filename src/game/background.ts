/**
 * Parallax backdrops for each level theme (sky colour is the camera background).
 */

import Phaser from 'phaser';
import { GAME_H, GAME_W, PX, U } from '../config';
import type { LevelDef } from '../level/builder';

export interface Backdrop {
  update(scrollX: number, scrollY: number, time: number): void;
}

export function createBackdrop(scene: Phaser.Scene, def: LevelDef): Backdrop {
  const layers: { obj: Phaser.GameObjects.TileSprite; factor: number }[] = [];
  const hills = (y: number, tint: number, factor: number, alpha = 1) => {
    const obj = scene.add
      .tileSprite(0, y, GAME_W / PX, 48, 'decor', 'hills')
      .setOrigin(0, 1)
      .setScale(PX)
      .setScrollFactor(0)
      .setTint(tint)
      .setAlpha(alpha)
      .setDepth(-90 + factor * 10);
    layers.push({ obj, factor });
  };
  const floaters: { obj: Phaser.GameObjects.Image; factor: number; baseX: number; speed: number }[] = [];
  const cloud = (x: number, y: number, factor: number, scale: number, alpha = 1) => {
    const obj = scene.add.image(x, y, 'decor', 'cloud').setScale(PX * scale).setScrollFactor(0).setAlpha(alpha).setDepth(-95 + factor * 10);
    floaters.push({ obj, factor, baseX: x, speed: 6 + Math.random() * 8 });
  };
  const bubbles: Phaser.GameObjects.Image[] = [];

  switch (def.backdrop) {
    case 'hills':
    case 'meadow':
      for (let i = 0; i < 7; i++) cloud(i * 330 + 60, 120 + (i % 3) * 70, 0.15, 1.2 + (i % 2) * 0.4);
      hills(GAME_H - 40, 0x9ad88a, 0.25);
      hills(GAME_H + 60, 0x5ab04a, 0.5);
      break;
    case 'sunset': {
      const g = scene.add.graphics().setScrollFactor(0).setDepth(-99);
      const bands = [0xffd08a, 0xffbf88, 0xffad80, 0xff9a7a, 0xf28a7a];
      bands.forEach((c, i) => g.fillStyle(c).fillRect(0, GAME_H * 0.45 + i * 90, GAME_W, 90));
      scene.add.circle(GAME_W * 0.7, GAME_H * 0.55, 150, 0xfff0a0).setScrollFactor(0).setDepth(-98);
      for (let i = 0; i < 5; i++) cloud(i * 420 + 100, 140 + (i % 2) * 90, 0.1, 1.5, 0.8);
      hills(GAME_H - 20, 0xb06a8a, 0.25);
      hills(GAME_H + 80, 0x7a4a6a, 0.5);
      break;
    }
    case 'castle': {
      const obj = scene.add
        .tileSprite(0, 0, GAME_W / PX, GAME_H / PX, 'items', 'wall')
        .setOrigin(0)
        .setScale(PX)
        .setScrollFactor(0)
        .setTint(0x3a2a4a)
        .setDepth(-95);
      layers.push({ obj, factor: 0.3 });
      // Arched windows
      for (let i = 0; i < 6; i++) {
        const w = scene.add.rectangle(i * 360 + 120, 420, 90, 180, 0x0a0614).setScrollFactor(0).setDepth(-94);
        floaters.push({ obj: w as unknown as Phaser.GameObjects.Image, factor: 0.3, baseX: i * 360 + 120, speed: 0 });
      }
      break;
    }
    case 'sky':
      for (let i = 0; i < 6; i++) cloud(i * 360, 180 + (i % 3) * 120, 0.1, 2, 0.7);
      for (let i = 0; i < 8; i++) cloud(i * 280 + 90, GAME_H - 80 - (i % 2) * 60, 0.35, 2.4);
      break;
    case 'reef': {
      const g = scene.add.graphics().setScrollFactor(0).setDepth(-99);
      for (let i = 0; i < 6; i++) {
        g.fillStyle(0xffffff, 0.05);
        g.fillTriangle(200 + i * 330, 0, 300 + i * 330, 0, 60 + i * 330, GAME_H);
      }
      hills(GAME_H + 30, 0x1a5a9a, 0.3);
      for (let i = 0; i < 18; i++) {
        bubbles.push(
          scene.add
            .image(Math.random() * GAME_W, Math.random() * GAME_H, 'items', 'bubbleSmall')
            .setScale(PX * (0.3 + Math.random() * 0.4))
            .setAlpha(0.6)
            .setScrollFactor(0)
            .setDepth(-80),
        );
      }
      break;
    }
  }

  return {
    update(scrollX, scrollY, time) {
      for (const l of layers) {
        l.obj.tilePositionX = (scrollX * l.factor) / PX;
        if (def.backdrop === 'castle') l.obj.tilePositionY = (scrollY * l.factor) / PX;
      }
      for (const f of floaters) {
        const span = GAME_W + 400;
        const x = f.baseX - scrollX * f.factor + time * f.speed;
        f.obj.x = ((((x + 200) % span) + span) % span) - 200;
      }
      for (const b of bubbles) {
        b.y -= 0.8 + (b.scale / PX) * 1.5;
        b.x += Math.sin(time * 2 + b.y / 50) * 0.3;
        if (b.y < -20) {
          b.y = GAME_H + 20;
          b.x = Math.random() * GAME_W;
        }
      }
    },
  };
}

/** World decorations placed by the level (bushes, torches, seaweed, throne, rainbow). */
export function placeDecor(scene: Phaser.Scene, kind: string, col: number, row: number): Phaser.GameObjects.Sprite {
  const x = col * U + U / 2;
  const bottom = (row + 1) * U;
  const s = scene.add.sprite(x, bottom, 'decor', kind === 'torch' ? 'torch0' : kind === 'weed' ? 'weed0' : kind).setOrigin(0.5, 1).setScale(PX).setDepth(2);
  if (kind === 'torch' || kind === 'weed') {
    let f = 0;
    scene.time.addEvent({
      delay: kind === 'torch' ? 150 : 500,
      loop: true,
      callback: () => {
        f = 1 - f;
        s.setFrame(`${kind}${f}`);
      },
    });
    if (kind === 'torch') scene.add.circle(x, bottom - 12 * PX, 70, 0xffb43a, 0.12).setDepth(1);
  }
  if (kind === 'rainbow') s.setScale(PX * 2).setAlpha(0.85).setDepth(1);
  return s;
}
