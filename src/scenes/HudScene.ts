/**
 * Heads-up display (PRD 14): coins/score, status line, timer, one message line, the big count-up
 * announcement, the pause menu and the end-of-level card. Runs on top of GameScene.
 */

import Phaser from 'phaser';
import { FONT, GAME_H, GAME_W, NUMBER_WORDS, PALETTE, PX, css, numberTextColor } from '../config';
import { Controller, input } from '../systems/input';
import { sfx } from '../systems/audio';
import { save, type TouchMode } from '../systems/save';
import type { EndInfo, GameScene } from './GameScene';

const style = (size: number, color = '#ffffff', bold = true): Phaser.Types.GameObjects.Text.TextStyle => ({
  fontFamily: FONT,
  fontSize: `${size}px`,
  fontStyle: bold ? 'bold' : 'normal',
  color,
});

interface MenuItem {
  label: () => string;
  action: () => void;
  left?: () => void;
  right?: () => void;
}

export class HudScene extends Phaser.Scene {
  ready = false;
  private game_!: GameScene;
  private coinText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private msgText!: Phaser.GameObjects.Text;
  private msgBg!: Phaser.GameObjects.Rectangle;
  private bigText!: Phaser.GameObjects.Text;
  private msgUntil = 0;
  private countEvents: Phaser.Time.TimerEvent[] = [];
  private ctrl = new Controller(null);
  private panel: Phaser.GameObjects.Container | null = null;
  private menu: { items: MenuItem[]; texts: Phaser.GameObjects.Text[]; frames: Phaser.GameObjects.Rectangle[]; index: number; horizontal: boolean } | null = null;
  private endState: { info: EndInfo; shown: number; target: number; bonusLeft: number; scoreText: Phaser.GameObjects.Text; bonusText: Phaser.GameObjects.Text; done: () => void; tick: number } | null = null;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.game_ = this.scene.get('Game') as GameScene;
    this.game_.hud = this;
    this.menu = null;
    this.panel = null;
    this.endState = null;
    this.countEvents = [];

    const bar = this.add.rectangle(0, 0, GAME_W, 96, 0x000000, 0.25).setOrigin(0);
    void bar;
    this.add.image(50, 48, 'items', 'coin0').setScale(PX * 0.8);
    this.coinText = this.add.text(84, 48, '×0', style(40)).setOrigin(0, 0.5).setStroke('#1a1a2a', 6);
    this.scoreText = this.add.text(230, 48, 'Score 0', style(40)).setOrigin(0, 0.5).setStroke('#1a1a2a', 6);
    this.statusText = this.add.text(GAME_W / 2 + 60, 48, '', style(32)).setOrigin(0.5).setStroke('#1a1a2a', 6);
    this.timeText = this.add.text(GAME_W - 260, 48, '', style(40)).setOrigin(1, 0.5).setStroke('#1a1a2a', 6);

    this.msgBg = this.add.rectangle(GAME_W / 2, 200, 100, 80, 0x1a1a2a, 0.55).setVisible(false);
    this.msgText = this.add.text(GAME_W / 2, 200, '', style(44)).setOrigin(0.5).setStroke('#1a1a2a', 8).setVisible(false);
    this.msgText.setWordWrapWidth(GAME_W - 300);
    this.msgText.setAlign('center');
    this.bigText = this.add.text(GAME_W / 2, 380, '', style(96)).setOrigin(0.5).setStroke('#1a1a2a', 12).setVisible(false);

    this.ready = true;
  }

  // ---------------------------------------------------------------- messages

  message(text: string, secs: number): void {
    this.msgText.setText(text).setVisible(true).setAlpha(1);
    this.msgBg.setSize(this.msgText.width + 60, this.msgText.height + 24).setVisible(true).setAlpha(1);
    this.msgBg.setPosition(GAME_W / 2, 200);
    this.msgUntil = this.time.now + secs * 1000;
  }

  /** "3… 4… FOUR!" with a chime per block. Returns the duration in seconds. */
  countUp(from: number, to: number): number {
    for (const e of this.countEvents) e.remove(false);
    this.countEvents = [];
    const steps: number[] = [];
    const dir = to > from ? 1 : -1;
    for (let k = from + dir; dir > 0 ? k <= to : k >= to; k += dir) steps.push(k);
    const per = steps.length <= 5 ? 0.3 : 0.22;
    let text = `${from}…`;
    this.bigText.setText(text).setColor('#ffffff').setVisible(true).setAlpha(1).setScale(1);
    steps.forEach((k, i) => {
      this.countEvents.push(
        this.time.delayedCall((i + 1) * per * 1000, () => {
          if (dir > 0) sfx.chime(k);
          else sfx.boop(k + 1);
          text += ` ${k}…`;
          this.bigText.setText(text);
        }),
      );
    });
    const end = (steps.length + 1) * per;
    this.countEvents.push(
      this.time.delayedCall(end * 1000, () => {
        if (dir > 0) sfx.sparkle();
        this.bigText.setText(`${NUMBER_WORDS[to].toUpperCase()}!`).setColor(numberTextColor(to)).setStroke(to === 10 ? '#e8312a' : '#1a1a2a', 12);
        this.bigText.setScale(0.6);
        this.tweens.add({ targets: this.bigText, scale: 1, duration: 250, ease: 'Back.easeOut' });
      }),
      this.time.delayedCall((end + 1.3) * 1000, () => this.tweens.add({ targets: this.bigText, alpha: 0, duration: 300 })),
    );
    return end;
  }

  // ---------------------------------------------------------------- per frame

  update(): void {
    input.poll(this.game.loop.frame);
    const g = this.game_;
    if (!g || !g.scene.isActive()) return;
    this.coinText.setText(`×${g.coins}`);
    this.scoreText.setText(`Score ${g.score}`);
    this.statusText.setText(g.statusLine());
    const t = Math.ceil(g.timeLeft);
    this.timeText.setText(`Time ${t}`);
    const low = g.timeLeft < 30 && !g.finishing;
    this.timeText.setColor(low && Math.floor(this.time.now / 250) % 2 === 0 ? css(PALETTE.red) : '#ffffff');

    if (this.msgText.visible && this.time.now > this.msgUntil) {
      this.msgText.setVisible(false);
      this.msgBg.setVisible(false);
    }

    if (this.menu) this.updateMenu();
    if (this.endState) this.updateEnd();
    this.shortcuts();
  }

  // ---------------------------------------------------------------- menus (pause and end card)

  private buildMenu(items: MenuItem[], x: number, y: number, horizontal: boolean, widths: number, colors?: number[]): void {
    const texts: Phaser.GameObjects.Text[] = [];
    const frames: Phaser.GameObjects.Rectangle[] = [];
    items.forEach((it, i) => {
      const px = horizontal ? x + (i - (items.length - 1) / 2) * (widths + 40) : x;
      const py = horizontal ? y : y + i * 130;
      const bg = this.add.rectangle(px, py, widths, 110, colors?.[i] ?? PALETTE.slate).setStrokeStyle(8, 0xffffff, 0);
      bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        if (!this.menu) return;
        this.menu.index = i;
        this.activate();
      });
      const t = this.add.text(px, py, it.label(), style(42)).setOrigin(0.5);
      this.panel!.add([bg, t]);
      texts.push(t);
      frames.push(bg);
    });
    this.menu = { items, texts, frames, index: 0, horizontal };
    this.highlight();
  }

  private highlight(): void {
    if (!this.menu) return;
    this.menu.frames.forEach((f, i) => {
      const on = i === this.menu!.index;
      f.setStrokeStyle(8, 0xffffff, on ? 1 : 0);
      f.setScale(on ? 1.06 : 1);
      this.menu!.texts[i].setScale(on ? 1.06 : 1);
    });
    this.menu.texts.forEach((t, i) => t.setText(this.menu!.items[i].label()));
  }

  private activate(): void {
    if (!this.menu) return;
    sfx.menuConfirm();
    this.menu.items[this.menu.index].action();
  }

  private updateMenu(): void {
    const m = this.menu!;
    const c = this.ctrl;
    c.update();
    const move = m.horizontal ? c.xPressed() : c.yPressed();
    if (move) {
      m.index = (m.index + move + m.items.length) % m.items.length;
      this.highlight();
    } else if (!m.horizontal && c.xPressed()) {
      const it = m.items[m.index];
      if (c.xPressed() < 0) it.left?.();
      else it.right?.();
      this.highlight();
    }
    if (c.pressed('confirm') || c.pressed('jump')) this.activate();
  }

  private closePanel(): void {
    this.panel?.destroy();
    this.panel = null;
    this.menu = null;
  }

  // ---------------------------------------------------------------- pause

  showPause(): void {
    this.closePanel();
    const p = this.add.container(0, 0).setDepth(100);
    this.panel = p;
    p.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive());
    p.add(this.add.rectangle(GAME_W / 2, GAME_H / 2 + 20, 760, 780, PALETTE.cream).setStrokeStyle(10, PALETTE.slate));
    p.add(this.add.text(GAME_W / 2, GAME_H / 2 - 300, 'Paused', style(72, css(PALETTE.brown))).setOrigin(0.5));
    const touchLabel = () => `Touch buttons: ${({ auto: 'Auto', on: 'On', off: 'Off' } as const)[save.touchButtons]}`;
    const cycle = (d: number) => {
      const modes: TouchMode[] = ['auto', 'on', 'off'];
      save.touchButtons = modes[(modes.indexOf(save.touchButtons) + d + 3) % 3];
      this.game.events.emit('touch-mode');
    };
    this.buildMenu(
      [
        { label: () => 'Keep playing', action: () => this.resumeGame() },
        { label: () => 'Restart level', action: () => this.game_.restartLevel() },
        { label: () => 'Main menu', action: () => this.game_.toMenu() },
        { label: touchLabel, action: () => cycle(1), left: () => cycle(-1), right: () => cycle(1) },
      ],
      GAME_W / 2,
      GAME_H / 2 - 160,
      false,
      620,
      [PALETTE.green, PALETTE.slate, PALETTE.slate, PALETTE.slate],
    );
    // Keep the Back/Pause button from instantly closing the menu it just opened.
    this.ctrl.update();
    this.time.delayedCall(0, () => {
      this.pauseWatcher = true;
    });
  }

  private pauseWatcher = false;

  private resumeGame(): void {
    this.closePanel();
    this.pauseWatcher = false;
    this.game_.resume();
  }

  // ---------------------------------------------------------------- end-of-level card

  showEnd(info: EndInfo): void {
    this.closePanel();
    const p = this.add.container(0, 0).setDepth(100);
    this.panel = p;
    const cx = GAME_W / 2;
    p.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.45).setOrigin(0).setInteractive());
    p.add(this.add.rectangle(cx, GAME_H / 2, 1240, 960, PALETTE.cream).setStrokeStyle(14, PALETTE.green));
    p.add(this.add.text(cx, 110, `World ${info.world} clear!`, style(72, css(PALETTE.brown))).setOrigin(0.5));

    // Stats row: coins and the two star icons
    p.add(this.add.image(cx - 400, 220, 'items', 'coin0').setScale(PX));
    p.add(this.add.text(cx - 360, 220, `×${info.coins}`, style(48, css(PALETTE.brown))).setOrigin(0, 0.5));
    const star = (x: number, on: boolean, isNew: boolean, frameOn: string, frameOff: string, label: string) => {
      p.add(this.add.image(x, 220, 'items', on ? frameOn : frameOff).setScale(PX * 1.1));
      p.add(this.add.text(x, 290, label, style(28, css(PALETTE.brown), false)).setOrigin(0.5));
      if (isNew) p.add(this.add.text(x + 60, 180, 'New!', style(32, css(PALETTE.red))).setOrigin(0.5).setAngle(12));
    };
    star(cx + 120, info.stars.plumber, info.stars.newPlumber, 'capOn', 'capOff', 'Mario');
    star(cx + 340, info.stars.number, info.stars.newNumber, 'blockOn', 'blockOff', 'Numberblock');

    const scoreText = this.add.text(cx, 370, `Score ${info.baseScore}`, style(64, css(PALETTE.brown))).setOrigin(0.5);
    const bonusText = this.add.text(cx, 440, `Time bonus +${info.timeBonus}`, style(40, css(PALETTE.slate))).setOrigin(0.5);
    p.add([scoreText, bonusText]);

    const finishCount = () => {
      if (!this.endState) return;
      this.endState.shown = this.endState.target;
      this.endState.bonusLeft = 0;
      scoreText.setText(`Score ${this.endState.target}`);
      bonusText.setText(`Time bonus +${info.timeBonus}`);
      if (info.rank === 0) {
        const tag = this.add.text(cx + 200, 380, 'New best!', style(40, css(PALETTE.red))).setOrigin(0, 0.5).setAngle(-8);
        p.add(tag);
        this.tweens.add({ targets: tag, scale: 1.15, yoyo: true, repeat: -1, duration: 400 });
      }
      this.showTop(info);
      this.buildMenu(
        [
          { label: () => 'Main menu', action: () => this.game_.toMenu() },
          { label: () => (info.last ? 'Play again' : 'Next level >'), action: () => this.game_.nextLevel() },
        ],
        cx,
        GAME_H / 2 + 380,
        true,
        420,
        [PALETTE.slate, PALETTE.green],
      );
      this.menu!.index = 1;
      this.highlight();
      this.endState = null;
    };
    this.endState = { info, shown: info.baseScore, target: info.baseScore + info.timeBonus, bonusLeft: info.timeBonus, scoreText, bonusText, done: finishCount, tick: 0 };
    if (info.timeBonus <= 0) finishCount();
  }

  private updateEnd(): void {
    const e = this.endState!;
    this.ctrl.update();
    if (this.ctrl.pressed('confirm') || this.ctrl.pressed('jump')) {
      e.done();
      return;
    }
    // Tick the time bonus into the score over about 1.8 s.
    const step = Math.max(1, Math.ceil(e.info.timeBonus / (1.8 * 60)));
    const add = Math.min(step, e.bonusLeft);
    e.bonusLeft -= add;
    e.shown += add;
    e.scoreText.setText(`Score ${e.shown}`);
    e.bonusText.setText(`Time bonus +${e.bonusLeft}`);
    e.tick++;
    if (e.tick % 4 === 0) sfx.tick();
    if (e.bonusLeft <= 0) e.done();
  }

  private showTop(info: EndInfo): void {
    const p = this.panel!;
    const cx = GAME_W / 2;
    p.add(this.add.rectangle(cx, 640, 900, 300, 0xffffff, 0.7).setStrokeStyle(4, PALETTE.brown));
    p.add(this.add.text(cx, 520, 'Best scores', style(40, css(PALETTE.brown))).setOrigin(0.5));
    const heroName: Record<string, string> = { plumber: 'Mario', number: 'Numberblock', coop: 'Team' };
    for (let i = 0; i < 3; i++) {
      const e = info.top[i];
      const y = 590 + i * 70;
      const isNew = i === info.rank;
      if (isNew) p.add(this.add.rectangle(cx, y, 860, 62, PALETTE.titleYellow, 0.8));
      const line = e ? `${i + 1}.  ${e.score}   ${heroName[e.hero] ?? e.hero}   ${Math.floor(e.seconds / 60)}:${String(e.seconds % 60).padStart(2, '0')}` : `${i + 1}.  —`;
      p.add(this.add.text(cx, y, line, style(38, css(PALETTE.brown), isNew)).setOrigin(0.5));
    }
  }

  /** Back/Pause closes the pause menu; M or Esc leaves the end card for the main menu. */
  private shortcuts(): void {
    if (this.menu && this.panel) {
      if (this.game_.paused) {
        if (this.pauseWatcher && (this.ctrl.pressed('pause') || this.ctrl.pressed('back'))) this.resumeGame();
      } else if (this.game_.finished && (input.keyPressed('KeyM') || input.keyPressed('Escape'))) this.game_.toMenu();
    }
  }
}
