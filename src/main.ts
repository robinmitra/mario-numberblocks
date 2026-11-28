import Phaser from 'phaser';
import { GAME_W, GAME_H, GRAVITY } from './config';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { input } from './systems/input';
import { unlock } from './systems/sfx';

// Browsers only allow sound after a real tap/click/key press.
input.onInteraction(unlock);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#74c0fc',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: GRAVITY }, debug: false },
  },
  // We read the keyboard and gamepads ourselves (see systems/input.ts).
  input: { keyboard: false, gamepad: false },
  scene: [BootScene, TitleScene, GameScene],
});

// Handy for debugging in the browser console.
(window as unknown as { game: Phaser.Game }).game = game;
