import Phaser from 'phaser';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import { GAME_W, GAME_H } from './config';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { OverlayScene } from './scenes/OverlayScene';
import { input } from './systems/input';
import { unlock } from './systems/audio';

// Browsers only allow sound after a real tap/click/key press.
input.onInteraction(unlock);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#5b9bf0',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // We read the keyboard and gamepads ourselves (see systems/input.ts).
  input: { keyboard: false, gamepad: false, activePointers: 4 },
  // Scene order is draw order: the Overlay (mute, pause, touch buttons) is always on top.
  scene: [BootScene, MenuScene, GameScene, HudScene, OverlayScene],
});

// Handy for debugging in the browser console.
(window as unknown as { game: Phaser.Game }).game = game;
