/**
 * Always-on-top layer (PRD 12 and 14):
 *  - speaker icon (mute) in the top-right corner on every screen
 *  - pause button while playing
 *  - on-screen touch buttons: ◀ ▶ (and ▼ for the Numberblock) bottom-left, JUMP and FIRE bottom-right.
 *    Auto mode shows them after a touch and hides them after a key press.
 */

import Phaser from 'phaser';
import { FONT, GAME_H, GAME_W } from '../config';
import { emptyState, input, type ControlState } from '../systems/input';
import { isMuted, onMuteChange, setMuted } from '../systems/audio';
import { save } from '../systems/save';

interface TouchButton {
  id: 'left' | 'right' | 'down' | 'jump' | 'fire';
  x: number;
  y: number;
  r: number;
  gfx: Phaser.GameObjects.Container;
  circle: Phaser.GameObjects.Arc;
}

const label = (size: number): Phaser.Types.GameObjects.Text.TextStyle => ({
  fontFamily: FONT,
  fontSize: `${size}px`,
  fontStyle: 'bold',
  color: '#ffffff',
});

export class OverlayScene extends Phaser.Scene {
  private speaker!: Phaser.GameObjects.Graphics;
  private pauseBtn!: Phaser.GameObjects.Container;
  private buttons: TouchButton[] = [];
  private touchSeen = false;
  private touchLayer!: Phaser.GameObjects.Container;

  constructor() {
    super('Overlay');
  }

  create(): void {
    this.input.addPointer(4);
    // Speaker
    const sx = GAME_W - 70;
    const sy = 64;
    const hit = this.add.circle(sx, sy, 46, 0x000000, 0.25).setInteractive({ useHandCursor: true });
    this.speaker = this.add.graphics();
    hit.on('pointerdown', () => setMuted(!isMuted()));
    this.drawSpeaker(sx, sy);
    onMuteChange(() => this.drawSpeaker(sx, sy));

    // Pause
    this.pauseBtn = this.add.container(GAME_W - 180, 64);
    const pb = this.add.circle(0, 0, 46, 0x000000, 0.25).setInteractive({ useHandCursor: true });
    this.pauseBtn.add([pb, this.add.rectangle(-12, 0, 12, 40, 0xffffff), this.add.rectangle(12, 0, 12, 40, 0xffffff)]);
    pb.on('pointerdown', () => this.game.events.emit('pause-request'));

    // Touch buttons
    this.touchLayer = this.add.container(0, 0);
    const mk = (id: TouchButton['id'], x: number, y: number, r: number, text: string, color: number) => {
      const gfx = this.add.container(x, y);
      const circle = this.add.circle(0, 0, r, color, 0.35).setStrokeStyle(6, 0xffffff, 0.8);
      gfx.add([circle, this.add.text(0, 0, text, label(id === 'jump' || id === 'fire' ? 38 : 56)).setOrigin(0.5)]);
      this.touchLayer.add(gfx);
      this.buttons.push({ id, x, y, r, gfx, circle });
    };
    mk('left', 150, GAME_H - 150, 100, '◀', 0x000000);
    mk('right', 380, GAME_H - 150, 100, '▶', 0x000000);
    mk('down', 265, GAME_H - 345, 80, '▼', 0x000000);
    mk('fire', GAME_W - 400, GAME_H - 130, 95, 'FIRE', 0xe8503a);
    mk('jump', GAME_W - 165, GAME_H - 220, 120, 'JUMP', 0x2fb83a);

    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') this.touchSeen = true;
    });
    input.onKey(() => {
      this.touchSeen = false;
    });
    input.touchProvider = () => this.readTouch();
  }

  private drawSpeaker(x: number, y: number): void {
    const g = this.speaker;
    g.clear();
    g.fillStyle(0xffffff);
    g.fillRect(x - 26, y - 10, 14, 20);
    g.fillTriangle(x - 14, y - 10, x + 4, y - 26, x + 4, y + 26);
    g.fillTriangle(x - 14, y - 10, x - 14, y + 10, x + 4, y + 26);
    if (isMuted()) {
      g.lineStyle(7, 0xe8503a);
      g.lineBetween(x + 12, y - 14, x + 32, y + 14);
      g.lineBetween(x + 32, y - 14, x + 12, y + 14);
    } else {
      g.lineStyle(5, 0xffffff);
      g.beginPath();
      g.arc(x + 6, y, 14, -0.8, 0.8);
      g.strokePath();
      g.beginPath();
      g.arc(x + 6, y, 26, -0.8, 0.8);
      g.strokePath();
    }
  }

  private get touchVisible(): boolean {
    if (!this.registry.get('inGame')) return false;
    const mode = save.touchButtons;
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    return this.touchSeen;
  }

  private readTouch(): ControlState {
    const s = emptyState();
    if (!this.touchVisible) return s;
    for (const p of this.input.manager.pointers) {
      if (!p.isDown) continue;
      for (const b of this.buttons) {
        if (b.id === 'down' && !this.registry.get('touchDown')) continue;
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        if (dx * dx + dy * dy > (b.r * 1.25) ** 2) continue;
        if (b.id === 'left') s.x = -1;
        else if (b.id === 'right') s.x = 1;
        else if (b.id === 'down') {
          s.down = true;
          s.y = 1;
        } else if (b.id === 'jump') {
          s.jump = true;
          s.confirm = true;
        } else s.fire = true;
      }
    }
    return s;
  }

  update(): void {
    const inGame = !!this.registry.get('inGame');
    this.pauseBtn.setVisible(inGame);
    const show = this.touchVisible;
    this.touchLayer.setVisible(show);
    if (!show) return;
    const t = input.touch.cur;
    for (const b of this.buttons) {
      if (b.id === 'down') b.gfx.setVisible(!!this.registry.get('touchDown'));
      const on = b.id === 'left' ? t.x < 0 : b.id === 'right' ? t.x > 0 : t[b.id];
      b.circle.setFillStyle(b.circle.fillColor, on ? 0.7 : 0.35);
    }
  }
}
