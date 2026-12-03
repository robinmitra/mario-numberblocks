/**
 * Start screens (PRD 3 and 14):
 *   Step 1: who do you want to play? [Mario] [Numberblock] [2 Players]
 *   (2 Players) Join: each player presses Jump on their controller or keyboard half
 *   Step 2: pick a level, pick Easy / Medium / Hard, then Play!
 *   "?" opens How to play.
 * All levels are always unlocked; progress shows as stars.
 */

import Phaser from 'phaser';
import { DIFF, DIFFICULTIES, FONT, GAME_H, GAME_W, PALETTE, PX, css, type Difficulty } from '../config';
import { Controller, input, type Device } from '../systems/input';
import { music, sfx } from '../systems/audio';
import { save, type PlayMode } from '../systems/save';
import { LEVELS } from '../level/levels';
import type { GameConfig } from './GameScene';

const style = (size: number, color = '#ffffff', bold = true): Phaser.Types.GameObjects.Text.TextStyle => ({
  fontFamily: FONT,
  fontSize: `${size}px`,
  fontStyle: bold ? 'bold' : 'normal',
  color,
});

type Step = 'hero' | 'join' | 'level' | 'help';

const HERO_CHOICES: { mode: PlayMode; label: string }[] = [
  { mode: 'plumber', label: 'Mario' },
  { mode: 'number', label: 'Numberblock' },
  { mode: 'coop', label: '2 Players' },
];

const LEVEL_COLORS = [0x3aa82a, 0xe0804a, 0x4a2a6a, 0x5aa8e8, 0x1a5aa0];

interface CardRef {
  root: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  badge?: Phaser.GameObjects.Container;
}

export class MenuScene extends Phaser.Scene {
  private step: Step = 'hero';
  private prevStep: Step = 'hero';
  private heroIndex = 0;
  private levelIndex = 0;
  private difficulty: Difficulty = 'easy';
  private ctrl = new Controller(null);
  private layer!: Phaser.GameObjects.Container;
  private cards: CardRef[] = [];
  private chips: Phaser.GameObjects.Container[] = [];
  private bestTexts: Phaser.GameObjects.Text[] = [];
  private starIcons: Phaser.GameObjects.Image[][] = [];
  /** Co-op seats: device id for Mario (0) and the Numberblock (1). */
  private seats: (string | null)[] = [null, null];
  private seatTexts: Phaser.GameObjects.Text[] = [];
  private joinHint!: Phaser.GameObjects.Text;

  constructor() {
    super('Menu');
  }

  init(data: { mode?: PlayMode; level?: number }): void {
    this.heroIndex = Math.max(0, HERO_CHOICES.findIndex((h) => h.mode === data?.mode));
    this.levelIndex = data?.level ?? 0;
    this.difficulty = save.difficulty;
    this.step = 'hero';
    this.seats = [null, null];
  }

  create(): void {
    this.registry.set('inGame', false);
    music.stop();
    this.cameras.main.setBackgroundColor(PALETTE.menuSky);
    for (let i = 0; i < 6; i++) {
      const c = this.add.image(i * 360 + 100, 180 + (i % 3) * 90, 'decor', 'cloud').setScale(PX * 1.4).setAlpha(0.9);
      this.tweens.add({ targets: c, x: c.x + 120, duration: 9000 + i * 1000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    this.add.rectangle(0, GAME_H - 110, GAME_W, 110, PALETTE.grass).setOrigin(0);
    this.add.rectangle(0, GAME_H - 110, GAME_W, 12, 0x2a8a20).setOrigin(0);
    this.add.text(GAME_W / 2 + 6, 98, 'Mario Numberblocks', style(110, css(PALETTE.titleShadow))).setOrigin(0.5);
    this.add.text(GAME_W / 2, 90, 'Mario Numberblocks', style(110, css(PALETTE.titleYellow))).setOrigin(0.5);
    this.add
      .text(GAME_W / 2, GAME_H - 55, 'Move ← →   Jump Space   Fire F   Lie flat ↓   Pause P   •   Controller: A jump, B fire', style(32))
      .setOrigin(0.5);
    // "?" how to play
    const help = this.add.container(80, 80);
    help.add(this.add.circle(0, 0, 52, 0xffffff).setStrokeStyle(6, PALETTE.titleShadow));
    help.add(this.add.text(0, 2, '?', style(64, css(PALETTE.titleShadow))).setOrigin(0.5));
    help.setSize(110, 110).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.showStep('help'));

    this.layer = this.add.container(0, 0);
    this.showStep('hero');
  }

  private clear(): void {
    this.layer.removeAll(true);
    this.cards = [];
    this.chips = [];
    this.bestTexts = [];
    this.starIcons = [];
    this.seatTexts = [];
  }

  private showStep(step: Step): void {
    if (step === 'help') this.prevStep = this.step === 'help' ? this.prevStep : this.step;
    this.step = step;
    this.clear();
    if (step === 'hero') this.buildHero();
    else if (step === 'join') this.buildJoin();
    else if (step === 'level') this.buildLevel();
    else this.buildHelp();
  }

  // ---------------------------------------------------------------- step 1: hero

  private card(x: number, y: number, w: number, h: number, color: number, onTap: () => void): CardRef {
    const root = this.add.container(x, y);
    const frame = this.add.rectangle(0, 0, w + 20, h + 20, 0xffffff).setVisible(false);
    const bg = this.add.rectangle(0, 0, w, h, color).setStrokeStyle(6, PALETTE.brown);
    root.add([frame, bg]);
    bg.setInteractive({ useHandCursor: true }).on('pointerdown', onTap);
    this.layer.add(root);
    return { root, frame };
  }

  private buildHero(): void {
    HERO_CHOICES.forEach((h, i) => {
      const x = GAME_W / 2 + (i - 1) * 560;
      const c = this.card(x, 520, 470, 520, PALETTE.cream, () => {
        this.heroIndex = i;
        this.confirmHero();
      });
      if (h.mode === 'plumber') {
        c.root.add(this.add.image(0, 20, 'mario', 'big-normal-stand').setScale(PX * 2));
      } else if (h.mode === 'number') {
        c.root.add(this.add.image(-120, 120, 'nb-1-s', 'open').setOrigin(0.5, 1).setScale(PX * 1.3));
        c.root.add(this.add.image(0, 120, 'nb-2-s', 'open').setOrigin(0.5, 1).setScale(PX * 1.3));
        c.root.add(this.add.image(120, 120, 'nb-3-s', 'open').setOrigin(0.5, 1).setScale(PX * 1.3));
        [1, 2, 3].forEach((n, k) =>
          c.root.add(this.add.text((k - 1) * 120, 120 - n * 65 - 40, String(n), style(48, ['#e8312a', '#f7941d', '#ffd21f'][k])).setOrigin(0.5).setStroke('#1a1a2a', 8)),
        );
      } else {
        c.root.add(this.add.image(-80, 120, 'mario', 'big-normal-stand').setOrigin(0.5, 1).setScale(PX * 1.5));
        c.root.add(this.add.image(90, 120, 'nb-2-s', 'open').setOrigin(0.5, 1).setScale(PX * 1.5));
      }
      c.root.add(this.add.text(0, 200, h.label, style(56, css(PALETTE.brown))).setOrigin(0.5));
      const badge = this.add.container(150, -240);
      badge.add(this.add.rectangle(0, 0, 200, 64, PALETTE.titleYellow).setStrokeStyle(4, PALETTE.brown));
      badge.add(this.add.text(0, 0, 'Selected', style(34, css(PALETTE.brown))).setOrigin(0.5));
      c.root.add(badge);
      c.badge = badge;
      this.cards.push(c);
    });
    this.layer.add(this.add.text(GAME_W / 2, 860, 'Use < > to choose, then press Enter (or tap a hero)', style(40)).setOrigin(0.5).setStroke('#2a3a8a', 6));
    this.highlightCards(this.heroIndex);
  }

  private highlightCards(index: number): void {
    this.cards.forEach((c, i) => {
      const on = i === index;
      c.frame.setVisible(on);
      c.badge?.setVisible(on);
      c.root.setScale(on ? 1.05 : 1);
    });
  }

  private confirmHero(): void {
    sfx.menuConfirm();
    if (HERO_CHOICES[this.heroIndex].mode === 'coop') this.showStep('join');
    else this.showStep('level');
  }

  // ---------------------------------------------------------------- 2 players: join

  private buildJoin(): void {
    this.layer.add(this.add.text(GAME_W / 2, 230, 'Who plays who?', style(64, css(PALETTE.titleYellow))).setOrigin(0.5).setStroke('#2a3a8a', 10));
    ['Mario', 'Numberblock'].forEach((name, i) => {
      const x = GAME_W / 2 + (i === 0 ? -330 : 330);
      const c = this.card(x, 560, 560, 460, PALETTE.cream, () => undefined);
      c.root.add(
        i === 0
          ? this.add.image(0, -40, 'mario', 'big-normal-stand').setScale(PX * 1.4)
          : this.add.image(0, 40, 'nb-2-s', 'open').setOrigin(0.5, 1).setScale(PX * 1.6),
      );
      c.root.add(this.add.text(0, 100, name, style(52, css(PALETTE.brown))).setOrigin(0.5));
      const t = this.add.text(0, 175, '', style(32, css(PALETTE.slate))).setOrigin(0.5).setAlign('center');
      c.root.add(t);
      this.seatTexts.push(t);
      this.cards.push(c);
    });
    this.joinHint = this.add.text(GAME_W / 2, 880, '', style(36)).setOrigin(0.5).setStroke('#2a3a8a', 6).setAlign('center');
    this.layer.add(this.joinHint);
    this.refreshSeats();
  }

  private refreshSeats(): void {
    const keysHint = ['Keyboard: W or Space', 'Keyboard: ↑'];
    this.seats.forEach((id, i) => {
      const d = id ? input.get(id) : null;
      this.seatTexts[i].setText(d ? `${d.label}\n< > to swap   Back to leave` : `Press JUMP to join\n(controller A, or ${keysHint[i]})`);
      this.cards[i].frame.setVisible(!!d);
    });
    const full = this.seats.every((s) => s);
    this.joinHint.setText(full ? 'Ready! Press Enter or Start to choose a level' : 'Each player presses Jump on their own controller or keyboard side.\nTouch screens are single-player.');
  }

  private updateJoin(): void {
    for (const d of input.joinable()) {
      const seat = this.seats.indexOf(d.id);
      if (seat < 0) {
        if (d.pressed('jump')) {
          const free = this.seats.indexOf(null);
          if (free >= 0) {
            this.seats[free] = d.id;
            sfx.menuConfirm();
            this.refreshSeats();
            return;
          }
        }
        continue;
      }
      if (d.pressed('back')) {
        this.seats[seat] = null;
        this.refreshSeats();
        return;
      }
      const x = d.xPressed();
      if (x) {
        const other = 1 - seat;
        [this.seats[seat], this.seats[other]] = [this.seats[other], this.seats[seat]];
        this.refreshSeats();
        return;
      }
      if (this.seats.every((s) => s) && (d.pressed('confirm') || d.pressed('pause'))) {
        sfx.menuConfirm();
        this.showStep('level');
        return;
      }
    }
    // Back with nobody joined returns to step 1.
    if (this.seats.every((s) => !s) && this.anyBack()) this.showStep('hero');
  }

  private anyBack(): boolean {
    return input.all().some((d: Device) => d.pressed('back'));
  }

  // ---------------------------------------------------------------- step 2: level

  private buildLevel(): void {
    const mode = HERO_CHOICES[this.heroIndex].mode;
    LEVELS.forEach((lv, i) => {
      const row = i < 3 ? 0 : 1;
      const col = i < 3 ? i - 1 : i - 3.5;
      const x = GAME_W / 2 + col * 470;
      const y = 300 + row * 300;
      const c = this.card(x, y, 430, 260, LEVEL_COLORS[i], () => {
        if (this.levelIndex === i) this.play();
        this.levelIndex = i;
        this.refreshLevel();
      });
      c.root.add(this.levelIcon(i, -140, 0));
      c.root.add(this.add.text(-50, -70, lv.id, style(40)).setOrigin(0, 0.5).setStroke('#1a1a2a', 6));
      c.root.add(this.add.text(-50, -20, lv.name, style(38)).setOrigin(0, 0.5).setStroke('#1a1a2a', 6));
      const cap = this.add.image(-20, 50, 'items', 'capOff').setScale(PX * 0.9);
      const blk = this.add.image(60, 50, 'items', 'blockOff').setScale(PX * 0.9);
      c.root.add([cap, blk]);
      this.starIcons.push([cap, blk]);
      const best = this.add.text(-50, 105, '', style(30)).setOrigin(0, 0.5).setStroke('#1a1a2a', 5);
      c.root.add(best);
      this.bestTexts.push(best);
      this.cards.push(c);
    });
    // Difficulty chips
    DIFFICULTIES.forEach((d, i) => {
      const chip = this.add.container(GAME_W / 2 - 520 + i * 260, 790);
      const bg = this.add.rectangle(0, 0, 230, 110, DIFF[d].color).setStrokeStyle(6, 0xffffff);
      chip.add([bg, this.add.text(0, 0, DIFF[d].label, style(42)).setOrigin(0.5).setStroke('#1a1a2a', 6)]);
      bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.setDifficulty(d));
      this.layer.add(chip);
      this.chips.push(chip);
    });
    // Back and Play!
    const back = this.add.container(GAME_W / 2 + 330, 790);
    const backBg = this.add.rectangle(0, 0, 200, 110, PALETTE.slate).setStrokeStyle(6, 0xffffff);
    back.add([backBg, this.add.text(0, 0, '< Back', style(40)).setOrigin(0.5)]);
    backBg.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.showStep('hero'));
    const play = this.add.container(GAME_W / 2 + 610, 790);
    const playBg = this.add.rectangle(0, 0, 300, 130, PALETTE.green).setStrokeStyle(8, 0xffffff);
    play.add([playBg, this.add.text(0, 0, 'Play!', style(60)).setOrigin(0.5).setStroke('#1a6a20', 8)]);
    playBg.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.play());
    this.tweens.add({ targets: play, scale: 1.05, yoyo: true, repeat: -1, duration: 600 });
    this.layer.add([back, play]);
    const who = mode === 'coop' ? '2 Players' : mode === 'plumber' ? 'Mario' : 'Numberblock';
    this.layer.add(this.add.text(GAME_W / 2, 905, `${who}  •  arrows pick a level, 1 / 2 / 3 or Tab for difficulty, Enter to play`, style(32)).setOrigin(0.5).setStroke('#2a3a8a', 6));
    this.refreshLevel();
  }

  private levelIcon(i: number, x: number, y: number): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const s = PX * 0.9;
    if (i === 0) {
      c.add(this.add.image(0, -20, 'items', 'q0').setScale(s));
      c.add(this.add.image(0, 60, 'items', 'mushroom').setScale(s));
    } else if (i === 1) {
      c.add(this.add.circle(10, -20, 40, 0xfff0a0));
      c.add(this.add.image(0, 60, 'items', 'lift').setScale(s));
    } else if (i === 2) {
      c.add(this.add.image(0, 20, 'items', 'bars').setScale(s * 1.4));
      c.add(this.add.text(0, 20, '6', style(44)).setOrigin(0.5).setStroke('#1a1a2a', 6));
    } else if (i === 3) {
      c.add(this.add.image(0, 0, 'decor', 'cloud').setScale(s * 1.2));
      c.add(this.add.image(0, 70, 'nblock', '#ffd21f').setScale(s * 1.4));
    } else {
      c.add(this.add.image(0, 20, 'enemies', 'crab-a').setScale(s));
      c.add(this.add.image(30, -50, 'items', 'bubbleSmall').setScale(s));
    }
    return c;
  }

  private setDifficulty(d: Difficulty): void {
    this.difficulty = d;
    save.difficulty = d;
    this.refreshLevel();
  }

  private refreshLevel(): void {
    const mode = HERO_CHOICES[this.heroIndex].mode;
    this.highlightCards(this.levelIndex);
    LEVELS.forEach((lv, i) => {
      const best = save.bestScore(lv.id, this.difficulty, mode);
      this.bestTexts[i].setText(`Best: ${best ?? '—'}`);
      this.starIcons[i][0].setFrame(save.hasStar(lv.id, 'plumber') ? 'capOn' : 'capOff');
      this.starIcons[i][1].setFrame(save.hasStar(lv.id, 'number') ? 'blockOn' : 'blockOff');
    });
    this.chips.forEach((c, i) => {
      const on = DIFFICULTIES[i] === this.difficulty;
      c.setAlpha(on ? 1 : 0.55).setScale(on ? 1.1 : 1);
    });
  }

  private play(): void {
    sfx.menuConfirm();
    const mode = HERO_CHOICES[this.heroIndex].mode;
    const cfg: GameConfig = { mode, level: this.levelIndex, difficulty: this.difficulty };
    if (mode === 'coop') cfg.devices = { plumber: [this.seats[0]!], number: [this.seats[1]!] };
    this.scene.start('Game', cfg);
  }

  // ---------------------------------------------------------------- how to play

  private buildHelp(): void {
    const cx = GAME_W / 2;
    this.layer.add(this.add.rectangle(cx, 560, 1700, 820, PALETTE.cream).setStrokeStyle(10, PALETTE.titleShadow).setInteractive());
    this.layer.add(this.add.text(cx, 200, 'How to play', style(64, css(PALETTE.brown))).setOrigin(0.5));
    const rows = [
      ['', 'Keyboard', 'Controller', 'Touch'],
      ['Move', '← →  or  A / D', 'Stick or D-pad', '◀ ▶'],
      ['Jump / swim', 'Space, W or ↑', 'A  (✕)', 'JUMP'],
      ['Fireball', 'F, X or Left Shift', 'B or X  (○ □)', 'FIRE'],
      ['Lie flat', '↓ or S', 'Down', '▼'],
      ['Pause', 'P or Esc', 'Start', 'II'],
      ['Difficulty', '1 / 2 / 3 or Tab', 'LB / RB', 'Tap a chip'],
    ];
    const colX = [cx - 620, cx - 260, cx + 180, cx + 560];
    rows.forEach((r, i) => {
      r.forEach((cell, j) => {
        this.layer.add(this.add.text(colX[j], 290 + i * 70, cell, style(i === 0 || j === 0 ? 38 : 34, css(i === 0 ? PALETTE.slate : PALETTE.brown), i === 0 || j === 0)).setOrigin(0.5));
      });
    });
    this.layer.add(
      this.add
        .text(cx, 830, '2 players on one keyboard: Mario uses W A S D + F, the Numberblock uses the arrows + Enter.\nGrow and shrink to the right number to open gates, build bridges and balance scales!', style(32, css(PALETTE.brown), false))
        .setOrigin(0.5)
        .setAlign('center'),
    );
    const ok = this.add.container(cx, 935);
    const okBg = this.add.rectangle(0, 0, 300, 110, PALETTE.green).setStrokeStyle(6, 0xffffff);
    ok.add([okBg, this.add.text(0, 0, 'OK', style(48)).setOrigin(0.5)]);
    okBg.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.showStep(this.prevStep));
    this.layer.add(ok);
  }

  // ---------------------------------------------------------------- update

  update(): void {
    input.poll(this.game.loop.frame);
    this.ctrl.update();
    const c = this.ctrl;
    switch (this.step) {
      case 'hero': {
        const x = c.xPressed();
        if (x) {
          this.heroIndex = (this.heroIndex + x + 3) % 3;
          this.highlightCards(this.heroIndex);
        }
        if (c.pressed('confirm') || c.pressed('jump')) this.confirmHero();
        if (input.keyPressed('Slash') && input.keyPressed('ShiftLeft')) this.showStep('help');
        break;
      }
      case 'join':
        this.updateJoin();
        break;
      case 'level': {
        const x = c.xPressed();
        const y = c.yPressed();
        if (x) this.levelIndex = (this.levelIndex + x + LEVELS.length) % LEVELS.length;
        if (y) this.levelIndex = y > 0 ? Math.min(LEVELS.length - 1, this.levelIndex + 3) : Math.max(0, this.levelIndex - 3);
        if (x || y) this.refreshLevel();
        const di = DIFFICULTIES.indexOf(this.difficulty);
        if (input.keyPressed('Digit1') || input.keyPressed('Numpad1')) this.setDifficulty('easy');
        if (input.keyPressed('Digit2') || input.keyPressed('Numpad2')) this.setDifficulty('medium');
        if (input.keyPressed('Digit3') || input.keyPressed('Numpad3')) this.setDifficulty('hard');
        if (input.keyPressed('Tab') || c.pressed('nextDiff')) this.setDifficulty(DIFFICULTIES[(di + 1) % 3]);
        if (c.pressed('prevDiff')) this.setDifficulty(DIFFICULTIES[(di + 2) % 3]);
        if (c.pressed('confirm')) this.play();
        else if (c.pressed('back')) this.showStep(HERO_CHOICES[this.heroIndex].mode === 'coop' ? 'join' : 'hero');
        break;
      }
      case 'help':
        if (c.pressed('confirm') || c.pressed('back') || c.pressed('jump')) this.showStep(this.prevStep);
        break;
    }
  }
}
