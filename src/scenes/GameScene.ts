import Phaser from 'phaser';
import { GAME_W, GAME_H, TILE, SLOT_NAMES } from '../config';
import { input } from '../systems/input';
import { sfx } from '../systems/sfx';
import { say, numberWord } from '../systems/speech';
import { scores } from '../systems/scores';
import { createBackground, type Background } from '../systems/background';
import { TILES, DOOR_W, DOOR_H } from '../systems/textures';
import { LEVELS, type LevelDef } from '../level/levels';
import { Hero } from '../entities/Hero';
import { Buddy } from '../entities/Buddy';
import { Numbling } from '../entities/Numbling';
import type { PlayerConfig } from '../types';

const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", "Helvetica Neue", sans-serif';
const EDGE = 14; // players can't leave the screen; this is the margin
const EDGE_PUSH_BUBBLE_TIME = 1.2;

type State = 'playing' | 'paused' | 'won';

interface Star extends Phaser.Physics.Arcade.Image {
  body: Phaser.Physics.Arcade.Body;
  collected?: boolean;
}

export class GameScene extends Phaser.Scene {
  private players: PlayerConfig[] = [];
  private level!: LevelDef;
  private levelIndex = 0;
  private layer!: Phaser.Tilemaps.TilemapLayer;
  private levelW = 0;
  private bg!: Background;

  private heroes: Hero[] = [];
  private buddies: Buddy[] = [];
  private numblings: Numbling[] = [];
  private stars: Star[] = [];
  private door!: Phaser.GameObjects.Image;
  private doorOpen = false;

  private collected = 0;
  private score = 0;
  private elapsed = 0;
  private state: State = 'playing';

  private sparkles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hudCells: Phaser.GameObjects.Image[] = [];
  private scoreText!: Phaser.GameObjects.Text;
  private overlay?: Phaser.GameObjects.Container;
  private overlayReadyAt = 0;

  constructor() {
    super('Game');
  }

  init(data: { players: PlayerConfig[]; levelIndex?: number }): void {
    this.players = data.players;
    this.levelIndex = data.levelIndex ?? 0;
    this.level = LEVELS[this.levelIndex];
    this.heroes = [];
    this.buddies = [];
    this.numblings = [];
    this.stars = [];
    this.hudCells = [];
    this.doorOpen = false;
    this.collected = 0;
    this.score = 0;
    this.elapsed = 0;
    this.state = 'playing';
    this.overlay = undefined;
  }

  create(): void {
    this.bg = createBackground(this);
    this.buildLevel();

    this.sparkles = this.add.particles(0, 0, 'spark', {
      speed: { min: 60, max: 220 },
      lifespan: 600,
      scale: { start: 1.4, end: 0 },
      tint: [0xffffff, 0xffd60a, 0xff8fab, 0x8ecae6],
      emitting: false,
    });
    this.sparkles.setDepth(50);

    // Colliders. Arrays are passed by reference, so Numblings spawned later are included too.
    this.physics.add.collider(this.heroes, this.layer);
    this.physics.add.collider(this.numblings, this.layer);
    this.physics.add.overlap(this.heroes, this.numblings, (a, b) => this.onHeroNumbling(a as unknown as Hero, b as unknown as Numbling));
    this.physics.add.overlap(this.buddies, this.numblings, (_a, b) => this.onBuddyNumbling(b as unknown as Numbling));
    this.physics.add.overlap([...this.heroes, ...this.buddies], this.stars, (_a, b) => this.collectStar(b as unknown as Star));

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.levelW, GAME_H);
    cam.scrollX = Phaser.Math.Clamp(this.heroCenterX() - GAME_W / 2, 0, this.levelW - GAME_W);

    this.buildHud();
    say(`${this.level.name}! Find ${numberWord(this.level.target)} stars!`);
  }

  // ------------------------------------------------------------------------------------------
  // Level construction
  // ------------------------------------------------------------------------------------------
  private buildLevel(): void {
    const rows = this.level.rows;
    const width = Math.max(...rows.map((r) => r.length));
    this.levelW = width * TILE;
    const data: number[][] = rows.map(() => Array.from({ length: width }, () => -1));
    const solidAt = (x: number, y: number) => y >= rows.length || '#=S'.includes(rows[y]?.[x] ?? '.');

    let spawn = { x: 3 * TILE, y: 15 * TILE };
    rows.forEach((row, y) => {
      for (let x = 0; x < width; x++) {
        const ch = row[x] ?? '.';
        const cx = x * TILE + TILE / 2;
        const bottom = (y + 1) * TILE;
        switch (ch) {
          case '#':
            data[y][x] = y > 0 && solidAt(x, y - 1) && rows[y - 1][x] === '#' ? TILES.DIRT : TILES.GRASS;
            break;
          case '=':
            data[y][x] = TILES.BRICK;
            break;
          case 'S':
            data[y][x] = TILES.STONE;
            break;
          case 'P':
            spawn = { x: cx, y: bottom };
            break;
          case '*':
            this.addStar(cx, y * TILE + TILE / 2);
            break;
          case 'D':
            this.door = this.add.image(cx, bottom, 'door', 'closed').setOrigin(0.5, 1).setDepth(2);
            this.add
              .text(cx, bottom - DOOR_H + 12, String(this.level.target), {
                fontFamily: FONT, fontSize: '22px', color: '#ffffff', stroke: '#5c677d', strokeThickness: 5,
              })
              .setOrigin(0.5, 0)
              .setDepth(3);
            break;
          default:
            if (ch >= '1' && ch <= '9') {
              this.numblings.push(new Numbling(this, cx, bottom, Number(ch), x % 2 === 0 ? -1 : 1));
            }
        }
      }
    });

    const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const tileset = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0);
    if (!tileset) throw new Error('tileset missing');
    const layer = map.createLayer(0, tileset, 0, 0);
    if (!layer) throw new Error('layer missing');
    this.layer = layer as Phaser.Tilemaps.TilemapLayer;
    this.layer.setCollisionByExclusion([-1]);
    this.layer.setDepth(0);

    // Players.
    let heroIndex = 0;
    for (const p of this.players) {
      const device = input.get(p.deviceId);
      if (!device) continue;
      if (p.kind === 'hero') {
        this.heroes.push(new Hero(this, spawn.x + heroIndex * 36, spawn.y, p.slot, device));
        heroIndex++;
      } else {
        this.buddies.push(new Buddy(this, spawn.x + 40, spawn.y - 140, p.slot, device));
      }
    }

    this.physics.world.setBounds(0, -400, this.levelW, GAME_H + 800);
  }

  private addStar(x: number, y: number): void {
    const star = this.physics.add.image(x, y, 'star') as Star;
    star.body.setAllowGravity(false);
    star.setDepth(4);
    this.tweens.add({ targets: star, y: y - 6, duration: 700 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.stars.push(star);
  }

  // ------------------------------------------------------------------------------------------
  // HUD: a ten-frame of collected stars (great for counting), plus the score.
  // ------------------------------------------------------------------------------------------
  private buildHud(): void {
    const g = this.add.graphics().setScrollFactor(0).setDepth(100);
    g.fillStyle(0xffffff, 0.85).fillRoundedRect(10, 10, 5 * 34 + 70, 2 * 34 + 14, 14);
    for (let i = 0; i < this.level.target; i++) {
      const cx = 24 + (i % 5) * 34 + 14;
      const cy = 17 + Math.floor(i / 5) * 34 + 14;
      g.lineStyle(2, 0x1d3557, 0.6).strokeRoundedRect(cx - 15, cy - 15, 30, 30, 6);
      const img = this.add.image(cx, cy, 'star').setScrollFactor(0).setDepth(101).setVisible(false);
      this.hudCells.push(img);
    }
    this.add.image(5 * 34 + 52, 52, 'door', 'closed').setScale(0.55).setScrollFactor(0).setDepth(101).setName('hudDoor');

    this.scoreText = this.add
      .text(GAME_W - 14, 14, '', { fontFamily: FONT, fontSize: '26px', color: '#ffffff', stroke: '#1d3557', strokeThickness: 6 })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(100);
    this.updateHud();
  }

  private updateHud(): void {
    this.hudCells.forEach((c, i) => c.setVisible(i < this.collected));
    const extra = Math.max(0, this.collected - this.level.target);
    this.scoreText.setText(`Score ${this.score}${extra ? `   +${extra} ★` : ''}`);
  }

  // ------------------------------------------------------------------------------------------
  // Main loop
  // ------------------------------------------------------------------------------------------
  update(_time: number, deltaMs: number): void {
    input.poll(this.game.loop.frame);
    const dt = Math.min(deltaMs / 1000, 1 / 20);

    if (this.state === 'won') {
      if (this.time.now > this.overlayReadyAt && this.anyPlayerPressed('jump', 'start')) this.backToTitle();
      return;
    }

    if (this.anyPlayerPressed('start')) {
      this.togglePause();
      return;
    }
    if (this.state === 'paused') {
      if (this.anyPlayerPressed('back')) this.backToTitle();
      else if (this.anyPlayerPressed('jump')) this.togglePause();
      return;
    }

    this.elapsed += dt;
    for (const h of this.heroes) {
      h.update(dt);
      if (h.device.pressed('bubble')) this.bubbleToPartner(h);
    }
    for (const b of this.buddies) {
      if (b.update(dt)) this.buddyPress(b);
      if (b.device.pressed('bubble') && this.heroes[0]) b.teleport(this.heroes[0].x, this.heroes[0].y - 90);
    }
    for (const n of this.numblings) n.update(dt, this.layer);

    this.updateCamera(dt);
    this.keepPlayersOnScreen(dt);
    this.handleFalls();
    this.recordSafeSpots();
    this.checkDoor();
    this.bg.update(this.cameras.main.scrollX);

    // Tidy up split Numblings.
    for (let i = this.numblings.length - 1; i >= 0; i--) {
      if (this.numblings[i].dead) this.numblings.splice(i, 1)[0].destroy();
    }
  }

  private anyPlayerPressed(...buttons: Array<'jump' | 'start' | 'back'>): boolean {
    return this.players.some((p) => {
      const d = input.get(p.deviceId);
      return !!d && buttons.some((b) => d.pressed(b));
    });
  }

  private heroCenterX(): number {
    if (!this.heroes.length) return GAME_W / 2;
    return this.heroes.reduce((s, h) => s + h.x, 0) / this.heroes.length;
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const target = Phaser.Math.Clamp(this.heroCenterX() - GAME_W / 2, 0, this.levelW - GAME_W);
    cam.scrollX += (target - cam.scrollX) * Math.min(1, dt * 5);
  }

  /**
   * Everybody shares one screen. If one hero keeps pushing against the edge because the other is
   * stuck behind, the stuck one gets bubbled over automatically.
   */
  private keepPlayersOnScreen(dt: number): void {
    const left = this.cameras.main.scrollX + EDGE;
    const right = this.cameras.main.scrollX + GAME_W - EDGE;
    for (const h of this.heroes) {
      if (h.x < left || h.x > right) {
        const vx = h.body.velocity.x;
        const vy = h.body.velocity.y;
        h.body.reset(Phaser.Math.Clamp(h.x, left, right), h.y);
        h.body.velocity.set(h.x <= left ? Math.max(0, vx) : Math.min(0, vx), vy);
      }
      const pushingRight = h.x >= right - 1 && h.device.cur.x > 0;
      const pushingLeft = h.x <= left + 1 && h.device.cur.x < 0;
      h.edgePush = pushingRight || pushingLeft ? h.edgePush + dt : 0;
      if (h.edgePush > EDGE_PUSH_BUBBLE_TIME && this.heroes.length > 1) {
        const others = this.heroes.filter((o) => o !== h);
        const stuck = others.reduce((a, b) => (Math.abs(b.x - h.x) > Math.abs(a.x - h.x) ? b : a));
        this.bubble(stuck, h.x - (pushingRight ? 40 : -40), h.y - 40);
        h.edgePush = 0;
      }
    }
    for (const b of this.buddies) {
      const x = Phaser.Math.Clamp(b.x, left + 10, right - 10);
      const y = Phaser.Math.Clamp(b.y, 30, GAME_H - 30);
      if (x !== b.x || y !== b.y) {
        const v = b.body.velocity.clone();
        b.body.reset(x, y);
        b.body.velocity.copy(v);
      }
    }
  }

  private handleFalls(): void {
    for (const h of this.heroes) {
      if (h.y < GAME_H + 80) continue;
      const partner = this.heroes.find((o) => o !== h && o.y < GAME_H && o.onFloor);
      if (partner) this.bubble(h, partner.x, partner.y - 50);
      else this.bubble(h, h.lastSafe.x, h.lastSafe.y - 10);
    }
    for (const n of this.numblings) {
      if (n.y > GAME_H + 200) n.dead = true;
    }
  }

  /** Remember solid ground (both feet supported) so we can respawn there after a fall. */
  private recordSafeSpots(): void {
    for (const h of this.heroes) {
      if (!h.onFloor) continue;
      const b = h.body;
      const below = b.bottom + 4;
      if (this.layer.hasTileAtWorldXY(b.left + 1, below) && this.layer.hasTileAtWorldXY(b.right - 1, below)) {
        h.lastSafe = { x: h.x, y: h.y };
      }
    }
  }

  private bubbleToPartner(h: Hero): void {
    const others = this.heroes.filter((o) => o !== h);
    if (!others.length) return;
    const p = others.reduce((a, b) => (b.x > a.x ? b : a));
    this.bubble(h, p.x, p.y - 50);
  }

  /** Pop a hero into a bubble and float them to a new spot. */
  private bubble(h: Hero, x: number, y: number): void {
    sfx.bubble();
    const bubble = this.add.image(h.x, h.y - 20, 'bubble').setDepth(30);
    this.tweens.add({
      targets: bubble,
      x,
      y: y - 20,
      duration: 450,
      ease: 'Sine.InOut',
      onComplete: () => {
        this.sparkles.explode(10, bubble.x, bubble.y);
        bubble.destroy();
      },
    });
    h.teleport(x, y);
  }

  // ------------------------------------------------------------------------------------------
  // Interactions
  // ------------------------------------------------------------------------------------------
  private onHeroNumbling(h: Hero, n: Numbling): void {
    if (n.dead || n.invulnerable > 0 || h.invulnerable > 0) return;
    const falling = h.body.velocity.y > 0;
    const fromAbove = h.body.bottom - n.body.top < 18;
    if (falling && fromAbove) {
      h.stompBounce();
      this.stomp(n);
    } else if (h.knockback <= 0) {
      const dir = Math.sign(h.x - n.x) || 1;
      h.bump(dir);
      n.dir = -dir;
      n.hop();
      sfx.boop();
    }
  }

  private stomp(n: Numbling): void {
    n.dead = true;
    n.body.enable = false;
    this.score += 50;
    sfx.stomp();

    if (n.value === 1) {
      this.sparkles.explode(16, n.x, n.y - 12);
      this.gainStars(1, n.x, n.y - 30);
      return;
    }

    // Split into two smaller numbers: 5 -> 2 + 3. A gentle way to meet number bonds.
    const a = Math.floor(n.value / 2);
    const b = n.value - a;
    sfx.split();
    this.sparkles.explode(12, n.x, n.y - n.height / 2);
    [
      { v: a, dx: -16, dir: -1 },
      { v: b, dx: 16, dir: 1 },
    ].forEach(({ v, dx, dir }) => {
      const child = new Numbling(this, n.x + dx, n.y - 2, v, dir);
      child.invulnerable = 0.6;
      child.body.velocity.set(dir * 140, -320);
      this.numblings.push(child);
    });
    this.floatText(n.x, n.y - n.height - 10, `${n.value} = ${a} + ${b}`, '#ffffff', 30);
    say(`${numberWord(n.value)}! ${numberWord(a)} and ${numberWord(b)}!`);
  }

  private onBuddyNumbling(n: Numbling): void {
    if (n.dead || n.tickleCooldown > 0) return;
    n.tickleCooldown = 1.2;
    n.hop();
    sfx.giggle();
  }

  private buddyPress(b: Buddy): void {
    this.sparkles.explode(14, b.x, b.y);
    sfx.chime();
  }

  private collectStar(star: Star): void {
    if (star.collected) return;
    star.collected = true;
    star.body.enable = false;
    this.tweens.killTweensOf(star);
    this.tweens.add({ targets: star, y: star.y - 30, alpha: 0, scale: 1.8, duration: 300, onComplete: () => star.destroy() });
    this.sparkles.explode(10, star.x, star.y);
    this.gainStars(1, star.x, star.y);
  }

  private gainStars(count: number, x: number, y: number): void {
    this.collected += count;
    this.score += 100 * count;
    sfx.collect();
    this.floatText(x, y, '+1', '#ffd60a', 24);
    // Count out loud: "seven!"
    if (this.collected <= this.level.target) say(`${numberWord(this.collected)}!`);
    this.updateHud();
    if (!this.doorOpen && this.collected >= this.level.target) this.openDoor();
  }

  private openDoor(): void {
    this.doorOpen = true;
    this.door.setFrame('open');
    (this.children.getByName('hudDoor') as Phaser.GameObjects.Image | null)?.setFrame('open');
    sfx.doorOpen();
    this.time.delayedCall(600, () => say(`${numberWord(this.level.target)} stars! The door is open!`));
    this.sparkles.explode(30, this.door.x, this.door.y - DOOR_H / 2);
    this.floatText(GAME_W / 2 + this.cameras.main.scrollX, 120, 'The door is open!', '#ffd60a', 40, 1800);
  }

  private checkDoor(): void {
    if (!this.doorOpen) return;
    const d = new Phaser.Geom.Rectangle(this.door.x - DOOR_W / 4, this.door.y - DOOR_H, DOOR_W / 2, DOOR_H);
    if (this.heroes.some((h) => Phaser.Geom.Intersects.RectangleToRectangle(h.getBounds(), d))) this.win();
  }

  private floatText(x: number, y: number, text: string, color: string, size: number, duration = 900): void {
    const t = this.add
      .text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#1d3557', strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(60);
    this.tweens.add({ targets: t, y: y - 40, alpha: { from: 1, to: 0 }, duration, ease: 'Cubic.In', onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------------------------------------
  // Pause / win
  // ------------------------------------------------------------------------------------------
  private togglePause(): void {
    if (this.state === 'paused') {
      this.state = 'playing';
      this.physics.resume();
      this.tweens.resumeAll();
      this.overlay?.destroy();
      this.overlay = undefined;
      return;
    }
    this.state = 'paused';
    this.physics.pause();
    this.tweens.pauseAll();
    this.overlay = this.makePanel('Paused', 'A / ✕  keep playing\nB / ○  back to the menu');
  }

  private makePanel(title: string, body: string): Phaser.GameObjects.Container {
    const c = this.add.container(GAME_W / 2, GAME_H / 2).setScrollFactor(0).setDepth(200);
    const g = this.add.graphics();
    g.fillStyle(0x1d3557, 0.88).fillRoundedRect(-260, -150, 520, 300, 24);
    g.lineStyle(5, 0xffd60a).strokeRoundedRect(-260, -150, 520, 300, 24);
    c.add(g);
    c.add(this.add.text(0, -95, title, { fontFamily: FONT, fontSize: '48px', color: '#ffd60a' }).setOrigin(0.5));
    c.add(this.add.text(0, 30, body, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', align: 'center', lineSpacing: 8 }).setOrigin(0.5));
    return c;
  }

  private win(): void {
    this.state = 'won';
    this.physics.pause();
    sfx.win();
    say('Hooray! You did it!');
    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(i * 250, () =>
        this.sparkles.explode(30, this.cameras.main.scrollX + Phaser.Math.Between(100, GAME_W - 100), Phaser.Math.Between(80, 300)),
      );
    }
    const timeSec = Math.round(this.elapsed);
    const timeBonus = Math.max(0, 180 - timeSec) * 10;
    this.score += timeBonus;
    this.updateHud();

    const names = this.players.map((p) => `${SLOT_NAMES[p.slot]}${p.kind === 'buddy' ? ' Buddy' : ''}`);
    const mins = Math.floor(timeSec / 60);
    const secs = String(timeSec % 60).padStart(2, '0');
    const body = `Stars: ${this.collected}\nTime: ${mins}:${secs}   (bonus ${timeBonus})\nScore: ${this.score}`;
    this.overlay = this.makePanel('Hooray!', body);
    const rankText = this.add
      .text(0, 120, 'Press A / ✕ to continue', { fontFamily: FONT, fontSize: '18px', color: '#a8dadc' })
      .setOrigin(0.5);
    this.overlay.add(rankText);
    this.overlayReadyAt = this.time.now + 1500;

    void scores
      .submit({ level: this.level.id, score: this.score, stars: this.collected, timeSec, players: names, date: new Date().toISOString() })
      .then(({ rank }) => {
        if (rank === 1 && this.overlay) {
          const best = this.add
            .text(0, -45, 'New best score!', { fontFamily: FONT, fontSize: '26px', color: '#ff8fab' })
            .setOrigin(0.5);
          this.overlay.add(best);
          this.tweens.add({ targets: best, scale: 1.15, duration: 400, yoyo: true, repeat: -1 });
        }
      });
  }

  private backToTitle(): void {
    window.speechSynthesis?.cancel();
    this.scene.start('Title', { players: this.players });
  }
}
