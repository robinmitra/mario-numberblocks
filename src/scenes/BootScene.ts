import Phaser from 'phaser';
import { generateAll } from '../art/sprites';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    generateAll(this);
    // Wait (briefly) for the rounded font so the first menu doesn't flash a fallback font.
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    const ready = fonts
      ? Promise.race([
          Promise.all([fonts.load('700 40px Fredoka'), fonts.load('400 40px Fredoka')]),
          new Promise((r) => setTimeout(r, 1500)),
        ])
      : Promise.resolve();
    ready.finally(() => {
      this.scene.start('Menu');
      this.scene.launch('Overlay');
    });
  }
}
