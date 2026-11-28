import Phaser from 'phaser';
import { GAME_W, GAME_H, MAX_PLAYERS, SLOT_COLORS, SLOT_NAMES } from '../config';
import { input, type Device } from '../systems/input';
import { sfx, audioRunning } from '../systems/sfx';
import { say } from '../systems/speech';
import { scores } from '../systems/scores';
import { createBackground } from '../systems/background';
import { LEVELS } from '../level/levels';
import type { PlayerConfig, PlayerKind } from '../types';

interface Slot {
  device: Device;
  kind: PlayerKind;
}

const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", "Helvetica Neue", sans-serif';

/** Join screen: each controller (or half of the keyboard) presses a button to join. */
export class TitleScene extends Phaser.Scene {
  private slots: Array<Slot | null> = [];
  private cards: Phaser.GameObjects.Container[] = [];
  private startHint!: Phaser.GameObjects.Text;
  private soundHint!: Phaser.GameObjects.Text;
  private bg!: ReturnType<typeof createBackground>;
  private scroll = 0;

  constructor() {
    super('Title');
  }

  init(data: { players?: PlayerConfig[] }): void {
    this.slots = new Array(MAX_PLAYERS).fill(null);
    // Coming back from a level: keep everyone joined.
    for (const p of data.players ?? []) {
      const device = input.get(p.deviceId);
      if (device) this.slots[p.slot] = { device, kind: p.kind };
    }
  }

  create(): void {
    this.cards = [];
    this.bg = createBackground(this);

    const title = this.add
      .text(GAME_W / 2, 70, 'Number Hop!', {
        fontFamily: FONT, fontSize: '72px', color: '#ffd60a', stroke: '#e85d04', strokeThickness: 10,
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: title, y: 78, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    this.add
      .text(GAME_W / 2, 135, 'Jump on the Numblings to split them. Collect 10 stars to open the door!', {
        fontFamily: FONT, fontSize: '20px', color: '#1d3557',
      })
      .setOrigin(0.5);

    // A few Numblings wandering about for decoration.
    [3, 1, 5, 2].forEach((n, i) => {
      const s = this.add.image(120 + i * 240, GAME_H - 8, `numbling-${n}`, 'open').setOrigin(0.5, 1);
      this.tweens.add({ targets: s, y: GAME_H - 20, duration: 400 + i * 70, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    });

    for (let i = 0; i < MAX_PLAYERS; i++) {
      const c = this.add.container(GAME_W / 2 + (i - 1.5) * 215, 280);
      this.cards.push(c);
    }

    this.startHint = this.add
      .text(GAME_W / 2, 420, '', { fontFamily: FONT, fontSize: '26px', color: '#ffffff', stroke: '#1d3557', strokeThickness: 6 })
      .setOrigin(0.5);
    this.tweens.add({ targets: this.startHint, scale: 1.06, duration: 600, yoyo: true, repeat: -1 });

    this.soundHint = this.add
      .text(GAME_W - 12, GAME_H - 10, 'Tap the screen once to turn on sound', {
        fontFamily: FONT, fontSize: '15px', color: '#1d3557', backgroundColor: '#ffffffaa', padding: { x: 6, y: 3 },
      })
      .setOrigin(1, 1);

    void this.showHighScores();
    this.renderCards();
  }

  private async showHighScores(): Promise<void> {
    const level = LEVELS[0];
    const top = await scores.top(level.id, 3);
    if (!top.length || !this.scene.isActive()) return;
    const lines = top.map((e, i) => `${i + 1}.  ${e.score}   (${e.players.join(' + ')})`);
    this.add
      .text(12, GAME_H - 10, ['Best scores', ...lines].join('\n'), {
        fontFamily: FONT, fontSize: '15px', color: '#1d3557', backgroundColor: '#ffffffaa', padding: { x: 8, y: 5 },
      })
      .setOrigin(0, 1);
  }

  update(_time: number, delta: number): void {
    input.poll(this.game.loop.frame);
    this.scroll += delta * 0.03;
    this.bg.update(this.scroll);
    this.soundHint.setVisible(!audioRunning());

    let changed = false;
    for (const device of input.all()) {
      if (!device.connected) continue;
      const slotIndex = this.slots.findIndex((s) => s?.device === device);
      if (slotIndex === -1) {
        if (device.pressed('jump') || device.pressed('action')) {
          const free = this.slots.indexOf(null);
          if (free !== -1) {
            this.slots[free] = { device, kind: 'hero' };
            sfx.join();
            say(`${SLOT_NAMES[free]} is ready!`);
            changed = true;
          }
        }
        continue;
      }
      const slot = this.slots[slotIndex]!;
      if (device.pressed('action')) {
        slot.kind = slot.kind === 'hero' ? 'buddy' : 'hero';
        sfx.chime();
        changed = true;
      } else if (device.pressed('back')) {
        this.slots[slotIndex] = null;
        sfx.leave();
        changed = true;
      } else if (device.pressed('start')) {
        this.tryStart();
        return;
      }
    }
    // Enter on the keyboard starts the game even if only a controller has joined.
    const kb = input.get('kb:wasd');
    if (kb?.pressed('start')) {
      this.tryStart();
      return;
    }
    // Disconnected controllers leave.
    this.slots.forEach((s, i) => {
      if (s && !s.device.connected) {
        this.slots[i] = null;
        changed = true;
      }
    });
    if (changed) this.renderCards();
  }

  private readyToStart(): boolean {
    return this.slots.some((s) => s?.kind === 'hero');
  }

  private tryStart(): void {
    if (!this.readyToStart()) {
      say('Pick a hero first!');
      this.cameras.main.shake(150, 0.005);
      return;
    }
    const players: PlayerConfig[] = [];
    this.slots.forEach((s, slot) => {
      if (s) players.push({ slot, deviceId: s.device.id, kind: s.kind });
    });
    sfx.doorOpen();
    this.scene.start('Game', { players, levelIndex: 0 });
  }

  private renderCards(): void {
    this.cards.forEach((card, i) => {
      card.removeAll(true);
      const s = this.slots[i];
      const color = SLOT_COLORS[i];
      const g = this.add.graphics();
      if (s) {
        g.fillStyle(0xffffff, 0.92).fillRoundedRect(-95, -90, 190, 180, 18);
        g.lineStyle(5, color).strokeRoundedRect(-95, -90, 190, 180, 18);
      } else {
        g.fillStyle(0xffffff, 0.45).fillRoundedRect(-95, -90, 190, 180, 18);
        g.lineStyle(3, 0xffffff, 0.9).strokeRoundedRect(-95, -90, 190, 180, 18);
      }
      card.add(g);

      if (!s) {
        card.add(
          this.add
            .text(0, 0, 'Press  A / ✕\nto join', { fontFamily: FONT, fontSize: '22px', color: '#1d3557', align: 'center' })
            .setOrigin(0.5),
        );
        return;
      }

      const name = `${SLOT_NAMES[i]} ${s.kind === 'hero' ? 'Hero' : 'Buddy'}`;
      const sprite =
        s.kind === 'hero'
          ? this.add.image(0, -32, `hero-${i}`, 'idle').setScale(2.1)
          : this.add.image(0, -32, `buddy-${i}`, 'open').setScale(1.7);
      this.tweens.add({ targets: sprite, y: -40, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      card.add(sprite);
      card.add(this.add.text(0, 26, name, { fontFamily: FONT, fontSize: '22px', color: `#${color.toString(16).padStart(6, '0')}` }).setOrigin(0.5));
      card.add(
        this.add
          .text(0, 64, `${s.device.label}\nY / △  hero or buddy\nB / ○  leave`, {
            fontFamily: FONT, fontSize: '11px', color: '#555', align: 'center',
          })
          .setOrigin(0.5),
      );
    });

    const heroes = this.slots.filter((s) => s?.kind === 'hero').length;
    const anyone = this.slots.some((s) => s);
    this.startHint.setText(
      !anyone
        ? 'Press a button on your controller to join'
        : heroes === 0
          ? 'Someone needs to be a Hero!'
          : 'Press START / Options (or Enter) to play!',
    );
  }
}
