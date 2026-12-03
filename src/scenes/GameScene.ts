/**
 * One level of play: loads the level data, runs the world, and wires every interaction rule.
 * The HUD, pause menu and end card live in HudScene, which runs on top.
 */

import Phaser from 'phaser';
import { DEBUG, DIFF, GAME_H, GAME_W, NUMBER_WORDS, PHYS, PX, SCORE, U, type DiffRule, type Difficulty } from '../config';
import { input, Controller } from '../systems/input';
import { music, sfx, duckMusic } from '../systems/audio';
import { save, type PlayMode } from '../systems/save';
import { overlaps, PhysicsWorld, type Rect } from '../world/physics';
import { loadLevel, LEVELS } from '../level/levels';
import type { BuiltLevel, ItemKind } from '../level/builder';
import { TILE } from '../art/sprites';
import { Hero, freshCarry, type HeroCarry } from '../game/Hero';
import { Block, Coin, Enemy, Fireball, PowerItem, type PowerKind } from '../game/entities';
import { Bridge, Castle, Checkpoint, Flagpole, Gate, Key, Lift, Pad, Scale } from '../game/puzzles';
import { createBackdrop, placeDecor, type Backdrop } from '../game/background';
import type { HudScene } from './HudScene';

export interface GameConfig {
  mode: PlayMode;
  level: number;
  difficulty: Difficulty;
  carry?: HeroCarry[];
  /** Co-op: device ids for Mario and for the Numberblock. */
  devices?: { plumber: string[]; number: string[] };
}

export interface EndInfo {
  world: string;
  name: string;
  coins: number;
  baseScore: number;
  timeBonus: number;
  seconds: number;
  rank: number;
  top: { score: number; hero: string; seconds: number }[];
  stars: { plumber: boolean; number: boolean; newPlumber: boolean; newNumber: boolean };
  last: boolean;
}

type NumberOp = { op: '+'; v: number } | { op: '-'; v: number } | { op: 'x' } | { op: '/' };

export class GameScene extends Phaser.Scene {
  cfg!: GameConfig;
  diff!: DiffRule;
  mode!: PlayMode;
  level!: BuiltLevel;
  world!: PhysicsWorld;
  water = false;
  levelWidth = 0;
  levelHeight = 0;

  heroes: Hero[] = [];
  enemies: Enemy[] = [];
  blocks: Block[] = [];
  coinsList: Coin[] = [];
  items: PowerItem[] = [];
  fireballs: Fireball[] = [];
  pads: Pad[] = [];
  gates: Gate[] = [];
  keys: Key[] = [];
  bridges: Bridge[] = [];
  scales: Scale[] = [];
  lifts: Lift[] = [];
  checkpoints: Checkpoint[] = [];
  flagpole: Flagpole | null = null;
  castle: Castle | null = null;

  score = 0;
  coins = 0;
  keysHeld = 0;
  timeLeft = 300;
  elapsed = 0;
  hurry = false;
  paused = false;
  private resumedFrame = -1;
  finishing = false;
  finished = false;
  private finishT = 0;
  private respawnAt = { x: 0, bottom: 0 };
  private pitFalls = new Map<number, number>();
  private carryAtStart: HeroCarry[] = [];
  private backdrop!: Backdrop;
  private pauseCtrl = new Controller(null);
  private frameNo = 0;
  private hintT = 0;
  hud: HudScene | null = null;
  pendingMessages: { text: string; secs: number }[] = [];

  constructor() {
    super('Game');
  }

  init(cfg: GameConfig): void {
    this.cfg = cfg;
    this.mode = cfg.mode;
    this.diff = DIFF[cfg.difficulty];
    this.heroes = [];
    this.enemies = [];
    this.blocks = [];
    this.coinsList = [];
    this.items = [];
    this.fireballs = [];
    this.pads = [];
    this.gates = [];
    this.keys = [];
    this.bridges = [];
    this.scales = [];
    this.lifts = [];
    this.checkpoints = [];
    this.flagpole = null;
    this.castle = null;
    this.score = 0;
    this.coins = 0;
    this.keysHeld = 0;
    this.elapsed = 0;
    this.hurry = false;
    this.paused = false;
    this.finishing = false;
    this.finished = false;
    this.finishT = 0;
    this.pitFalls.clear();
    this.hud = null;
    this.pendingMessages = [];
  }

  // ---------------------------------------------------------------- building the level

  solidTile(col: number, row: number): boolean {
    if (col < 0 || col >= this.level.cols) return true;
    if (row < 0) return this.water;
    if (row >= this.level.rows) return false;
    const ch = this.level.tiles[row][col];
    return ch === '#' || ch === 'B' || ch === '[' || ch === ']';
  }

  lavaAt(col: number, row: number): boolean {
    return this.level.tiles[row]?.[col] === '~';
  }

  create(): void {
    this.level = loadLevel(this.cfg.level);
    const def = this.level.def;
    this.water = !!def.water;
    this.levelWidth = this.level.cols * U;
    this.levelHeight = this.level.rows * U;
    this.timeLeft = this.diff.clock;
    this.cameras.main.setBackgroundColor(def.sky);
    this.world = new PhysicsWorld({ cols: this.level.cols, rows: this.level.rows, solidAt: (c, r) => this.solidTile(c, r) });

    this.backdrop = createBackdrop(this, def);
    this.buildTiles();

    let start = { x: 3 * U, bottom: 12 * U };
    for (const o of this.level.objects) {
      const bottom = (o.y + 1) * U;
      switch (o.t) {
        case 'start':
          start = { x: o.x * U + U / 2, bottom };
          break;
        case 'q':
          this.blocks.push(new Block(this, 'q', o.x, o.y, o.item));
          break;
        case 'brick':
          this.blocks.push(new Block(this, 'brick', o.x, o.y));
          break;
        case 'coin':
          this.coinsList.push(new Coin(this, o.x, o.y));
          break;
        case 'pick':
          if (this.mode === 'plumber') this.coinsList.push(new Coin(this, o.x, o.y));
          else this.items.push(new PowerItem(this, o.kind, o.x * U + U / 2, bottom, false));
          break;
        case 'enemy':
          this.enemies.push(new Enemy(this, o.kind, o.x * U + U / 2, bottom));
          break;
        case 'pad':
          this.pads.push(new Pad(this, o.x, o.y, o.delta, this.water, this.mode === 'plumber'));
          break;
        case 'spring':
          this.pads.push(new Pad(this, o.x, o.y, 0, false, true));
          break;
        case 'gate':
          this.gates.push(new Gate(this, o.x, o.y, o.n, this.mode === 'plumber' ? 'locked' : 'number'));
          break;
        case 'scale': {
          if (this.mode === 'plumber') this.gates.push(new Gate(this, o.gateX, o.y, o.n, 'locked'));
          else {
            const gate = new Gate(this, o.gateX, o.y, o.n, 'scale');
            this.gates.push(gate);
            this.scales.push(new Scale(this, o.x, o.y, o.n, gate));
          }
          break;
        }
        case 'bridge': {
          const withSwitches = this.mode === 'plumber';
          const bridge = new Bridge(this, o.x, o.y, o.n, withSwitches);
          if (withSwitches) {
            const red = new Block(this, 'switchRed', o.x - 3, o.y - 3);
            const green = new Block(this, 'switchGreen', o.x - 1, o.y - 3);
            red.onBump = () => bridge.retract();
            green.onBump = () => bridge.build(null, () => this.puzzleSolved(null, 'The bridge is ready!'));
            this.blocks.push(red, green);
          }
          this.bridges.push(bridge);
          break;
        }
        case 'key':
          if (this.mode === 'plumber') this.keys.push(new Key(this, o.x * U + U / 2, o.y * U + U / 2));
          break;
        case 'lift':
          this.lifts.push(new Lift(this, o.x, o.y, o.axis, o.range, o.w, o.speed));
          break;
        case 'checkpoint':
          this.checkpoints.push(new Checkpoint(this, o.x, o.y));
          break;
        case 'flag':
          this.flagpole = new Flagpole(this, o.x, o.y);
          break;
        case 'castle':
          this.castle = new Castle(this, o.x, o.y, def.castle);
          break;
        case 'decor':
          placeDecor(this, o.kind, o.x, o.y);
          break;
        case 'sign':
          break;
      }
    }
    this.respawnAt = start;

    // Heroes
    const carry = this.cfg.carry ?? (this.mode === 'coop' ? [freshCarry('plumber'), freshCarry('number')] : [freshCarry(this.mode)]);
    this.carryAtStart = carry.map((c) => ({ ...c }));
    carry.forEach((c, i) => {
      let ids: string[] | null = null;
      if (this.mode === 'coop' && this.cfg.devices) ids = c.kind === 'plumber' ? this.cfg.devices.plumber : this.cfg.devices.number;
      const hero = new Hero(this, c, start.x - i * 1.3 * U, start.bottom, new Controller(ids), i);
      this.heroes.push(hero);
    });

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.levelWidth, this.levelHeight);
    cam.scrollX = 0;
    cam.scrollY = this.levelHeight - GAME_H;

    this.scene.launch('Hud');
    this.hud = null;
    music.play(def.song);
    music.setTempo(1);

    const greet = this.heroes.map((h) => (h.kind === 'number' ? `Hello, I am ${NUMBER_WORDS[h.n]}!` : "Hello, I'm Mario!")).join('  ');
    this.message(greet, 2.5);

    this.events.once('shutdown', () => this.onShutdown());
    this.game.events.on('pause-request', this.requestPause, this);
    this.registry.set('inGame', true);
    this.registry.set('touchDown', this.mode !== 'plumber');
    if (DEBUG) this.installDebug();
  }

  private onShutdown(): void {
    this.game.events.off('pause-request', this.requestPause, this);
    this.registry.set('inGame', false);
  }

  private buildTiles(): void {
    const { rows, cols, tiles } = this.level;
    const data: number[][] = [];
    for (let r = 0; r < rows; r++) {
      const line: number[] = [];
      for (let c = 0; c < cols; c++) {
        const ch = tiles[r][c];
        const above = r > 0 ? tiles[r - 1][c] : '.';
        let t = -1;
        if (ch === '#') t = above === '#' || above === 'B' ? TILE.FILL : TILE.TOP;
        else if (ch === 'B') t = TILE.BLOCK;
        else if (ch === '[') t = above === '[' ? TILE.PIPE_L : TILE.PIPE_TL;
        else if (ch === ']') t = above === ']' ? TILE.PIPE_R : TILE.PIPE_TR;
        else if (ch === '~') t = above === '~' ? TILE.LAVA : TILE.LAVA_TOP;
        line.push(t);
      }
      data.push(line);
    }
    const map = this.make.tilemap({ data, tileWidth: 16, tileHeight: 16 });
    const tileset = map.addTilesetImage('tiles', `tiles-${this.level.def.theme}`, 16, 16, 0, 0)!;
    const layer = map.createLayer(0, tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    layer.setScale(PX).setDepth(5);
  }

  // ---------------------------------------------------------------- helpers used by entities

  playSfx(name: keyof typeof sfx, arg?: number): void {
    (sfx[name] as (n?: number) => void)(arg);
  }

  message(text: string, secs = 2.5): void {
    if (this.hud?.ready) this.hud.message(text, secs);
    else this.pendingMessages.push({ text, secs });
  }

  tip(text: string): void {
    this.message(text, 4);
  }

  addScore(points: number, x?: number, y?: number): void {
    const p = Math.round(points * this.diff.scoreMult);
    this.score += p;
    if (x !== undefined && y !== undefined) this.floatText(`+${p}`, x, y, '#ffffff', 34);
  }

  floatText(text: string, x: number, y: number, color: string, size: number): void {
    const t = this.add
      .text(x, y, text, { fontFamily: '"Fredoka", sans-serif', fontSize: `${size}px`, fontStyle: 'bold', color })
      .setOrigin(0.5)
      .setStroke('#1a1a2a', 6)
      .setDepth(40);
    this.tweens.add({ targets: t, y: y - U, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }

  sparkleAt(x: number, y: number, count = 10): void {
    for (let i = 0; i < count; i++) {
      const s = this.add.image(x, y, 'items', 'sparkle').setScale(PX * 0.6).setDepth(41);
      const a = (i / count) * Math.PI * 2;
      this.tweens.add({
        targets: s,
        x: x + Math.cos(a) * 1.5 * U,
        y: y + Math.sin(a) * 1.5 * U,
        alpha: 0,
        scale: PX * 0.2,
        duration: 600,
        onComplete: () => s.destroy(),
      });
    }
  }

  spawnFireball(hero: Hero): void {
    const b = hero.body;
    this.fireballs.push(new Fireball(this, hero, b.cx + hero.facing * b.w * 0.6, b.y + Math.min(b.h * 0.4, U * 0.6), hero.facing));
    sfx.fireball();
  }

  // ---------------------------------------------------------------- numbers

  changeNumber(hero: Hero, change: NumberOp): void {
    const a = hero.n;
    let raw: number;
    let text: string;
    switch (change.op) {
      case '+':
        raw = a + change.v;
        text = `${a} + ${change.v} = ${raw}`;
        break;
      case 'x':
        raw = a * 2;
        text = `${a} × 2 = ${raw}`;
        break;
      case '-': {
        const v = Math.min(change.v, a - 1);
        raw = a - v;
        text = `${a} − ${v} = ${raw}`;
        break;
      }
      case '/':
        raw = Math.max(1, Math.floor(a / 2));
        text = a % 2 === 0 ? `${a} ÷ 2 = ${raw}` : `Half of ${a} is ${raw} and a bit`;
        break;
    }
    if (raw > 10) text += '   Ten is the biggest!';
    const b = Math.max(1, Math.min(10, raw));
    if (b === a) {
      this.message(text, 2.5);
      return;
    }
    hero.setNumber(b);
    this.message(text, 3);
    const dur = this.hud?.countUp(a, b) ?? 0;
    duckMusic(dur + 0.3);
  }

  // ---------------------------------------------------------------- update loop

  update(_time: number, deltaMs: number): void {
    input.poll(this.game.loop.frame);
    this.frameNo++;
    if (this.hud?.ready && this.pendingMessages.length) {
      const m = this.pendingMessages.pop()!;
      this.pendingMessages = [];
      this.hud.message(m.text, m.secs);
    }
    const dt = Math.min(deltaMs / 1000, 1 / 30);

    this.pauseCtrl.update();
    // The HUD updates before this scene, so ignore the same press that just closed the pause menu.
    if (!this.paused && !this.finished && this.pauseCtrl.pressed('pause') && this.game.loop.frame !== this.resumedFrame) this.requestPause();
    if (this.paused || this.finished) return;

    const t = this.time.now / 1000;
    for (const l of this.lifts) l.update(dt);
    for (const s of this.scales) s.update(dt);
    this.world.carry([...this.heroes.map((h) => h.body), ...this.enemies.map((e) => e.body), ...this.items.map((i) => i.body)]);

    for (const h of this.heroes) {
      h.update(dt);
      if (h.state === 'play') this.heroInteractions(h);
    }
    if (this.finishing) this.updateFinish(dt);

    for (const e of this.enemies) e.update(dt);
    this.enemies = this.enemies.filter((e) => !e.dead || e.sprite.active);
    this.enemyInteractions();
    for (const it of this.items) it.update(dt);
    this.items = this.items.filter((i) => !i.taken);
    for (const f of this.fireballs) f.update(dt);
    this.fireballInteractions();
    this.fireballs = this.fireballs.filter((f) => !f.dead);
    for (const b of this.blocks) b.update(t);
    for (const c of this.coinsList) c.update(t);
    for (const k of this.keys) k.update(dt);
    for (const g of this.gates) g.hintCooldown = Math.max(0, g.hintCooldown - dt);
    for (const b of this.bridges) b.hintCooldown = Math.max(0, b.hintCooldown - dt);
    for (const s of this.scales) s.hintCooldown = Math.max(0, s.hintCooldown - dt);
    this.hintT = Math.max(0, this.hintT - dt);

    this.updateCamera(dt);
    this.backdrop.update(this.cameras.main.scrollX, this.cameras.main.scrollY, t);
    if (!this.finishing) this.updateTimer(dt);
    if (this.mode === 'coop' && !this.finishing) this.coopCatchUp(dt);
  }

  private updateTimer(dt: number): void {
    this.elapsed += dt;
    if (this.timeLeft <= 0) return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft < 30 && !this.hurry) {
      this.hurry = true;
      sfx.hurry();
      music.setTempo(1.2);
      this.message('Hurry up!', 2);
    }
    if (this.timeLeft <= 0 && this.cfg.difficulty !== 'easy') {
      this.message("Time's up!", 2.5);
      sfx.die();
      for (const h of this.heroes) this.respawn(h);
      this.timeLeft = this.diff.clock;
      this.hurry = false;
      music.setTempo(1);
    }
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const active = this.heroes.filter((h) => h.state !== 'inside');
    if (!active.length) return;
    const cx = active.reduce((s, h) => s + h.body.cx, 0) / active.length;
    const cy = active.reduce((s, h) => s + h.body.y + h.body.h / 2, 0) / active.length;
    const ahead = active.length === 1 ? active[0].facing * 2 * U : 0;
    const k = 1 - Math.exp(-dt * 6);
    const tx = Phaser.Math.Clamp(cx + ahead - GAME_W / 2, 0, this.levelWidth - GAME_W);
    const ty = Phaser.Math.Clamp(cy - GAME_H * 0.55, 0, this.levelHeight - GAME_H);
    cam.scrollX += (tx - cam.scrollX) * k;
    cam.scrollY += (ty - cam.scrollY) * k;
  }

  // ---------------------------------------------------------------- hero interactions

  private heroRect(h: Hero, grow = 0): Rect {
    const b = h.body;
    return { x: b.x - grow, y: b.y, w: b.w + grow * 2, h: b.h };
  }

  private heroInteractions(h: Hero): void {
    const b = h.body;

    // Bumped blocks
    if (b.bumped.length) {
      const block = b.bumped.find((s) => s.owner instanceof Block)?.owner as Block | undefined;
      if (block) this.bumpBlock(h, block);
      else sfx.bump();
    }

    // Pads and springs
    for (const p of this.pads) {
      let arrived = false;
      if (p.solid) arrived = b.ground === p.solid && h.prevGround !== p.solid;
      else arrived = b.justLanded && b.cx > p.rect.x && b.cx < p.rect.x + p.rect.w && Math.abs(b.bottom - p.rect.y) < 8;
      if (!arrived) continue;
      p.press();
      if (p.delta === 0 || h.kind === 'plumber' || p.asSpring) {
        h.launch(PHYS.springHeight);
        sfx.spring();
      } else if (p.delta > 0) {
        if (h.n >= 10) this.message('Ten is the biggest!', 2);
        else {
          sfx.powerUp();
          this.changeNumber(h, { op: '+', v: 1 });
        }
      } else if (h.n <= 1) this.message('One is the smallest!', 2);
      else this.changeNumber(h, { op: '-', v: 1 });
    }

    // Scale pans
    for (const s of this.scales) {
      if (b.ground === s.pan && h.prevGround !== s.pan) this.landOnScale(h, s);
      else if (h.prevGround === s.pan && b.ground !== s.pan && !s.balanced) s.setTilt(-1);
    }

    // Lava and pits
    const c0 = Math.floor(b.x / U);
    const c1 = Math.floor((b.x + b.w - 1) / U);
    const rowFeet = Math.floor((b.bottom - 4) / U);
    let inLava = false;
    for (let c = c0; c <= c1; c++) if (this.lavaAt(c, rowFeet)) inLava = true;
    if (inLava || b.y > this.levelHeight + U) {
      this.onPit(h);
      return;
    }

    // Coins
    const hr = this.heroRect(h);
    for (const c of this.coinsList) {
      if (!c.taken && overlaps(hr, c.rect)) {
        c.taken = true;
        c.sprite.destroy();
        this.addCoin(1);
      }
    }
    this.coinsList = this.coinsList.filter((c) => !c.taken);

    // Power-ups
    for (const it of this.items) {
      if (!it.taken && !it.emerging && overlaps(hr, it.body)) this.collect(h, it);
    }

    // Keys
    for (const k of this.keys) {
      if (!k.taken && overlaps(hr, k.rect)) {
        k.taken = true;
        k.sprite.destroy();
        this.keysHeld++;
        sfx.key();
        this.message('You found a key!', 2);
      }
    }
    this.keys = this.keys.filter((k) => !k.taken);

    // Gates and doors
    for (const g of this.gates) if (!g.open) this.gateCheck(h, g);

    // Bridges
    for (const br of this.bridges) this.bridgeCheck(h, br);

    // Checkpoints
    for (const cp of this.checkpoints) {
      if (!cp.passed && b.cx >= cp.col * U) {
        cp.pass();
        sfx.checkpoint();
        this.message('Checkpoint!', 1.5);
        this.respawnAt = { x: cp.col * U + U / 2, bottom: (cp.row + 1) * U };
      }
    }

    // Flagpole
    if (this.flagpole && !this.finishing && b.x + b.w >= this.flagpole.x - U / 2 - 4) this.startFinish();
  }

  private bumpBlock(h: Hero, block: Block): void {
    // Knock away enemies standing on the block.
    for (const e of this.enemies) {
      if (!e.dead && e.body.ground === block.solid) {
        e.knock(e.body.cx < block.solid.x + U / 2 ? -1 : 1);
        sfx.kick();
        this.addScore(SCORE.enemy, e.body.cx, e.body.y);
      }
    }
    const top = block.solid.y;
    const cx = block.solid.x + U / 2;
    if (block.kind === 'switchGreen' || block.kind === 'switchRed') {
      block.bumpAnim();
      sfx.bump();
      block.onBump?.();
      return;
    }
    if (block.kind === 'brick') {
      if (h.isBig) {
        sfx.brickBreak();
        this.blocks = this.blocks.filter((x) => x !== block);
        block.breakApart();
      } else {
        sfx.bump();
        block.bumpAnim();
      }
      return;
    }
    // ? block
    block.bumpAnim();
    if (block.used) {
      sfx.bump();
      return;
    }
    block.markUsed();
    const item = block.item as ItemKind;
    if (item === 'coin') {
      this.popCoin(cx, top);
      return;
    }
    let kind: PowerKind;
    if (item === '+1' || item === '+2' || item === 'x2') kind = this.mode === 'plumber' ? 'mushroom' : item;
    else kind = item;
    sfx.itemAppear();
    this.items.push(new PowerItem(this, kind, cx, top, true));
  }

  private popCoin(cx: number, top: number): void {
    const s = this.add.sprite(cx, top, 'items', 'coin0').setScale(PX).setDepth(12);
    this.tweens.add({ targets: s, y: top - 2 * U, duration: 250, yoyo: true, onComplete: () => s.destroy() });
    this.addCoin(1);
  }

  addCoin(n: number): void {
    this.coins += n;
    this.addScore(SCORE.coin * n);
    sfx.coin();
  }

  private collect(h: Hero, it: PowerItem): void {
    it.remove();
    const x = it.body.cx;
    const y = it.body.y;
    this.addScore(SCORE.powerUp, x, y);
    let kind = it.kind;
    // Number pickups grow Mario; a mushroom grows the Numberblock by one.
    if (h.kind === 'plumber' && (kind === '+1' || kind === '+2' || kind === 'x2')) kind = 'mushroom';
    if (h.kind === 'number' && kind === 'mushroom') kind = '+1';
    switch (kind) {
      case 'mushroom':
        if (h.power === 'small') {
          sfx.powerUp();
          h.setPower('big');
          this.message('Big Mario!', 1.5);
        } else {
          this.coins += 5;
          sfx.coin();
          this.message('+5 coins!', 1.5);
        }
        break;
      case 'flower':
        sfx.fire();
        if (h.kind === 'plumber') h.setPower('fire');
        else {
          h.numberFire = true;
          h.refreshLook();
        }
        this.message('Fire power! Press F, X or B to throw fireballs.', 3);
        break;
      case 'star':
        sfx.star();
        h.starT = this.diff.star;
        this.message('Star power!', 1.5);
        break;
      case 'clock':
        sfx.powerUp();
        this.timeLeft += 30;
        this.message('+30 seconds!', 1.5);
        break;
      case '+1':
      case '+2':
        sfx.powerUp();
        this.changeNumber(h, { op: '+', v: kind === '+1' ? 1 : 2 });
        break;
      case 'x2':
        sfx.powerUp();
        this.changeNumber(h, { op: 'x' });
        break;
    }
  }

  // ---------------------------------------------------------------- puzzles

  private hintFor(target: number, n: number, what: string): string {
    const d = target - n;
    return `This ${what} needs ${target}. You are ${n}. ${d > 0 ? `Add ${d}!` : `Take away ${-d}!`}`;
  }

  private puzzleSolved(at: { x: number; y: number } | null, text: string): void {
    sfx.sparkle();
    this.message(text, 2.5);
    const x = at?.x ?? this.cameras.main.scrollX + GAME_W / 2;
    const y = at?.y ?? this.cameras.main.scrollY + GAME_H / 2;
    this.addScore(SCORE.puzzle, x, y);
    this.sparkleAt(x, y, 14);
  }

  private gateCheck(h: Hero, g: Gate): void {
    const touching = overlaps(this.heroRect(h, 8), g.solid);
    const near = Math.abs(h.body.cx - (g.col * U + U / 2)) < 6 * U && h.body.cx < g.col * U;
    if (g.style === 'number') {
      if (h.kind === 'number') {
        if (touching && h.n === g.n) {
          g.openUp();
          sfx.gate();
          this.puzzleSolved({ x: g.col * U + U / 2, y: g.solid.y + g.solid.h - 2 * U }, `${NUMBER_WORDS[g.n]}! The gate opens!`);
        } else if ((touching || (near && this.diff.earlyHints)) && g.hintCooldown <= 0 && h.n !== g.n) {
          g.hintCooldown = touching ? 3 : 8;
          this.message(this.hintFor(g.n, h.n, 'gate'), 3);
        }
      } else if (touching && g.hintCooldown <= 0) {
        g.hintCooldown = 4;
        this.message(`The Numberblock must be ${g.n} to open this gate!`, 3);
      }
    } else if (g.style === 'locked') {
      if (!touching) return;
      if (this.keysHeld > 0) {
        this.keysHeld--;
        g.openUp();
        sfx.key();
        this.puzzleSolved({ x: g.col * U + U / 2, y: g.solid.y + g.solid.h - 2 * U }, 'Unlocked!');
      } else if (g.hintCooldown <= 0) {
        g.hintCooldown = 2;
        g.fails++;
        sfx.locked();
        if (g.fails >= 3) {
          g.fails = -100;
          this.keys.push(new Key(this, h.body.cx - h.facing * 1.5 * U, h.body.bottom - 1.2 * U));
          this.message("Here's a spare key!", 2.5);
        } else this.message('This door is locked. Find a key! Bounce on a spring to reach it.', 3);
      }
    } else if (touching && g.hintCooldown <= 0) {
      g.hintCooldown = 4;
      this.message('Balance the scale to open this gate!', 3);
    }
  }

  private bridgeCheck(h: Hero, br: Bridge): void {
    if (br.built || br.building) return;
    const signX = br.signCol * U + U / 2;
    const d = Math.abs(h.body.cx - signX);
    if (br.withSwitches) {
      if (d < 4 * U && this.diff.earlyHints && br.hintCooldown <= 0) {
        br.hintCooldown = 8;
        this.message('Bump the green → switch to build the bridge!', 3);
      }
      return;
    }
    if (h.kind !== 'number') return;
    const atSign = d < 1.6 * U && h.body.onGround;
    if (atSign && h.n === br.n) {
      br.build({ x: h.body.cx, y: h.body.y }, () =>
        this.puzzleSolved({ x: (br.signCol + 1 + br.n / 2) * U, y: br.row * U - U }, `${NUMBER_WORDS[br.n]} blocks make the bridge!`),
      );
    } else if ((atSign || (d < 6 * U && this.diff.earlyHints)) && br.hintCooldown <= 0 && h.n !== br.n) {
      br.hintCooldown = atSign ? 3 : 8;
      this.message(this.hintFor(br.n, h.n, 'bridge'), 3);
    }
  }

  private landOnScale(h: Hero, s: Scale): void {
    if (s.balanced) return;
    if (h.kind !== 'number') {
      if (s.hintCooldown <= 0) {
        s.hintCooldown = 4;
        this.message('Only the Numberblock can balance the scale!', 2.5);
      }
      return;
    }
    if (h.n === s.n) {
      s.balanced = true;
      s.setTilt(0);
      s.gate.openUp();
      sfx.gate();
      this.puzzleSolved({ x: h.body.cx, y: h.body.y - U }, `Balanced! ${s.n} = ${s.n}`);
    } else if (h.n < s.n) {
      s.setTilt(-1);
      this.message(`Too light! ${h.n} is less than ${s.n}. Add ${s.n - h.n}!`, 3.5);
    } else {
      s.setTilt(1);
      this.message(`Too heavy! ${h.n} is more than ${s.n}. Take away ${h.n - s.n}!`, 3.5);
    }
  }

  // ---------------------------------------------------------------- enemies and fireballs

  private enemyInteractions(): void {
    for (const e of this.enemies) {
      if (e.dead || !e.active) continue;
      for (const h of this.heroes) {
        if (h.state !== 'play' || !overlaps(h.body, e.body)) continue;
        const dir = Math.sign(e.body.cx - h.body.cx) || 1;
        if (h.starT > 0) {
          e.knock(dir);
          sfx.kick();
          this.addScore(SCORE.enemy, e.body.cx, e.body.y);
          break;
        }
        const stomp = e.kind === 'walker' && h.body.vy >= 0 && h.prevBottom <= e.body.y + 0.4 * U;
        if (stomp) {
          e.squash();
          sfx.stomp();
          h.stompBounce();
          this.addScore(SCORE.enemy, e.body.cx, e.body.y);
          break;
        }
        this.hurtHero(h, e.kind, -dir);
      }
    }
    // Enemies turn around when they bump into each other.
    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i];
        const b = this.enemies[j];
        if (a.dead || b.dead || !overlaps(a.body, b.body)) continue;
        if (a.body.cx < b.body.cx) {
          a.dir = -1;
          b.dir = 1;
        } else {
          a.dir = 1;
          b.dir = -1;
        }
      }
    }
  }

  private fireballInteractions(): void {
    for (const f of this.fireballs) {
      if (f.dead) continue;
      for (const e of this.enemies) {
        if (e.dead || !overlaps(f.body, e.body)) continue;
        e.knock(Math.sign(f.body.vx) || 1);
        f.pop();
        sfx.kick();
        this.addScore(SCORE.enemy, e.body.cx, e.body.y);
        break;
      }
    }
  }

  hurtHero(h: Hero, kind: 'walker' | 'spiky', awayDir: number): void {
    if (h.safeT > 0 || h.state !== 'play') return;
    if (h.kind === 'plumber') {
      if (h.power === "small") { this.lose(h); return; }
      if (this.diff.plumberStraightToSmall) h.setPower('small');
      else h.setPower(h.power === 'fire' ? 'big' : 'small');
      this.message((h.power as string) === 'small' ? 'Ouch! Small again.' : 'Ouch! No more fire.', 2);
    } else if (h.numberFire) {
      h.numberFire = false;
      h.refreshLook();
      this.message('Ouch! No more fire.', 2);
    } else if (h.n === 1) {
      return this.lose(h);
    } else if (kind === 'walker') {
      this.changeNumber(h, { op: '-', v: this.diff.walkerHit });
    } else {
      this.changeNumber(h, { op: '/' });
    }
    sfx.hurt();
    h.safeT = this.diff.safeTime;
    h.body.vx = awayDir * 5 * U;
    h.body.vy = -6 * U * (this.water ? 0.5 : 1);
  }

  /** "One hit and you're out" (small Mario) or a hit while the Numberblock is 1. */
  private lose(h: Hero): void {
    sfx.die();
    const partner = this.partnerOf(h);
    if (partner) {
      this.bubbleTo(h, { x: partner.body.cx, bottom: partner.body.bottom }, 'Bubble ride to your friend!');
      return;
    }
    if (this.diff.bubbleRescue) {
      const spot = this.groundSpotNear(h.body.cx - h.facing * 3 * U, -h.facing);
      this.bubbleTo(h, spot, 'Oops! Bubble rescue!');
      h.safeT = 3;
    } else {
      this.respawn(h);
      this.message('Back to the checkpoint!', 2);
    }
  }

  // ---------------------------------------------------------------- pits, bubbles and respawns

  private partnerOf(h: Hero): Hero | null {
    if (this.mode !== 'coop') return null;
    const p = this.heroes.find((o) => o !== h && o.state === 'play' && o.body.onGround);
    return p ?? null;
  }

  private onPit(h: Hero): void {
    const partner = this.partnerOf(h);
    if (partner) {
      sfx.bubble();
      this.bubbleTo(h, { x: partner.body.cx, bottom: partner.body.bottom }, 'Bubble ride to your friend!');
      return;
    }
    if (!this.diff.bubbleRescue) {
      sfx.die();
      this.respawn(h);
      this.message('Back to the checkpoint!', 2);
      return;
    }
    const safe = h.lastSafe;
    const safeCol = Math.floor(safe.x / U);
    // Bridge gaps always float you back, with a hint.
    const bridge = this.bridges.find((br) => !br.built && Math.abs(safeCol - br.signCol) <= 2);
    if (bridge) {
      this.bubbleTo(h, safe, bridge.withSwitches ? 'Bump the green → switch to build the bridge!' : `Be ${bridge.n} to build the bridge!`);
      return;
    }
    const key = Math.round(safe.x / U);
    const count = (this.pitFalls.get(key) ?? 0) + 1;
    this.pitFalls.set(key, count);
    if (count === 1) this.bubbleTo(h, safe, 'Try again!');
    else {
      const dir = h.body.cx >= safe.x ? 1 : -1;
      this.bubbleTo(h, this.farEdge(safeCol, dir), 'Let me help you across!');
      this.pitFalls.set(key, 0);
    }
  }

  bubbleTo(h: Hero, target: { x: number; bottom: number }, text?: string): void {
    h.state = 'bubble';
    h.body.ghost = true;
    h.body.vx = 0;
    h.body.vy = 0;
    sfx.bubble();
    if (text) this.message(text, 2.5);
    const b = h.body;
    const dist = Math.hypot(target.x - b.cx, target.bottom - b.bottom);
    const lift = { x: b.x, y: Math.min(b.y, target.bottom - b.h) - 1.5 * U };
    this.tweens.chain({
      targets: b,
      tweens: [
        { y: lift.y, duration: 450, ease: 'Sine.easeOut' },
        { x: target.x - b.w / 2, duration: Phaser.Math.Clamp(dist * 0.6, 500, 1600), ease: 'Sine.easeInOut' },
        { y: target.bottom - b.h - 4, duration: 450, ease: 'Sine.easeIn' },
      ],
      onComplete: () => {
        b.ghost = false;
        b.vx = 0;
        b.vy = 0;
        h.state = 'play';
        h.safeT = Math.max(h.safeT, 1.5);
        h.offscreenT = 0;
      },
    });
  }

  /** Lowest walkable surface in a column (row index of the solid tile), or -1. */
  groundRow(col: number): number {
    for (let r = this.level.rows - 1; r >= 2; r--) {
      if (this.solidTile(col, r) && !this.solidTile(col, r - 1) && !this.solidTile(col, r - 2) && !this.lavaAt(col, r - 1)) return r;
    }
    return -1;
  }

  private groundSpotNear(x: number, dir: number): { x: number; bottom: number } {
    let col = Phaser.Math.Clamp(Math.floor(x / U), 1, this.level.cols - 2);
    for (let i = 0; i < 40; i++) {
      const r = this.groundRow(col);
      if (r > 0 && this.groundRow(col + 1) > 0 && this.groundRow(col - 1) > 0) return { x: col * U + U / 2, bottom: r * U };
      col = Phaser.Math.Clamp(col + (dir || 1), 1, this.level.cols - 2);
    }
    return { x: this.respawnAt.x, bottom: this.respawnAt.bottom };
  }

  private farEdge(fromCol: number, dir: number): { x: number; bottom: number } {
    let col = fromCol;
    let sawGap = false;
    for (let i = 0; i < 30; i++) {
      col += dir;
      const r = this.groundRow(col);
      if (r < 0) sawGap = true;
      else if (sawGap) return this.groundSpotNear((col + dir) * U, dir);
    }
    return this.groundSpotNear(fromCol * U, -dir);
  }

  respawn(h: Hero): void {
    // Search forward from the checkpoint for solid ground, so you never respawn over a pit.
    const spot = this.groundSpotNear(this.respawnAt.x, 1);
    const b = h.body;
    b.x = spot.x - b.w / 2;
    b.y = spot.bottom - b.h;
    b.vx = 0;
    b.vy = 0;
    b.ghost = false;
    h.state = 'play';
    h.safeT = this.diff.safeTime;
    h.lastSafe = { x: spot.x, bottom: spot.bottom };
  }

  private coopCatchUp(dt: number): void {
    const cam = this.cameras.main;
    for (const h of this.heroes) {
      if (h.state !== 'play') continue;
      const off = h.body.x + h.body.w < cam.scrollX || h.body.x > cam.scrollX + GAME_W;
      h.offscreenT = off ? h.offscreenT + dt : 0;
      if (h.offscreenT > 0.5) {
        const p = this.partnerOf(h);
        if (p) this.bubbleTo(h, { x: p.body.cx, bottom: p.body.bottom }, 'Catch up!');
      }
    }
  }

  // ---------------------------------------------------------------- finishing the level

  private startFinish(): void {
    if (!this.flagpole || !this.castle) return;
    this.finishing = true;
    music.stop();
    sfx.flagpole();
    const pole = this.flagpole;
    for (const h of this.heroes) {
      h.state = 'flag';
      h.facing = 1;
      h.body.ghost = false;
      h.body.vx = 0;
      h.body.vy = 0;
      h.body.x = pole.x - h.body.w - 4;
      h.safeT = 0;
      h.starT = 0;
    }
    this.tweens.add({ targets: pole.flag, y: pole.bottom - 1.6 * U, duration: 1300, ease: 'Sine.easeIn' });
    this.finishT = 0;
  }

  private updateFinish(dt: number): void {
    this.finishT += dt;
    const pole = this.flagpole!;
    const castle = this.castle!;
    let allDown = true;
    for (const h of this.heroes) {
      const b = h.body;
      if (h.state === 'flag') {
        b.y = Math.min(b.y + 6 * U * dt, pole.bottom - b.h);
        if (b.bottom < pole.bottom - 1) allDown = false;
      }
    }
    if (allDown && this.heroes.some((h) => h.state === 'flag') && this.finishT > 1.4) {
      sfx.fanfare();
      for (const h of this.heroes) {
        h.state = 'walk';
        h.body.x = pole.x + 12;
      }
      this.finishT = 0;
    }
    for (const h of this.heroes) {
      if (h.state !== 'walk') continue;
      const b = h.body;
      b.vx = 3 * U;
      b.vy = Math.min(b.vy + PHYS.gravity * U * dt, PHYS.maxFall * U);
      this.world.move(b, dt);
      if (b.cx >= castle.doorX || this.finishT > 6) {
        b.x = castle.doorX - b.w / 2;
        b.y = castle.bottom - b.h;
        h.state = 'inside';
        this.tweens.add({ targets: h.sprite, alpha: 0, scaleX: PX * 0.6, scaleY: PX * 0.6, duration: 700 });
      }
    }
    if (this.heroes.every((h) => h.state === 'inside') && !this.finished) {
      this.finished = true;
      this.time.delayedCall(900, () => this.levelComplete());
    }
  }

  private levelComplete(): void {
    const def = this.level.def;
    const timeBonus = Math.round(Math.ceil(this.timeLeft) * SCORE.timePerSecond * this.diff.scoreMult);
    const final = this.score + timeBonus;
    const had = { plumber: save.hasStar(def.id, 'plumber'), number: save.hasStar(def.id, 'number') };
    const kinds = this.mode === 'coop' ? (['plumber', 'number'] as const) : [this.mode];
    for (const k of kinds) save.setStar(def.id, k);
    const seconds = Math.round(this.elapsed);
    const entry = { score: final, hero: this.mode, seconds, date: new Date().toISOString().slice(0, 10) };
    const rank = save.submitScore(def.id, this.cfg.difficulty, this.mode, entry);
    const info: EndInfo = {
      world: def.id,
      name: def.name,
      coins: this.coins,
      baseScore: this.score,
      timeBonus,
      seconds,
      rank,
      top: save.topScores(def.id, this.cfg.difficulty, this.mode),
      stars: {
        plumber: save.hasStar(def.id, 'plumber'),
        number: save.hasStar(def.id, 'number'),
        newPlumber: !had.plumber && save.hasStar(def.id, 'plumber'),
        newNumber: !had.number && save.hasStar(def.id, 'number'),
      },
      last: this.cfg.level >= LEVELS.length - 1,
    };
    this.hud?.showEnd(info);
  }

  // ---------------------------------------------------------------- pause, restart, menus

  requestPause(): void {
    if (this.paused || this.finishing || !this.hud?.ready) return;
    this.paused = true;
    sfx.pause();
    this.tweens.pauseAll();
    this.time.paused = true;
    this.hud.showPause();
  }

  resume(): void {
    this.paused = false;
    this.resumedFrame = this.game.loop.frame;
    this.tweens.resumeAll();
    this.time.paused = false;
  }

  restartLevel(): void {
    this.scene.stop('Hud');
    this.scene.restart({ ...this.cfg, carry: this.carryAtStart });
  }

  nextLevel(): void {
    const next = this.cfg.level + 1;
    this.scene.stop('Hud');
    if (next >= LEVELS.length) this.scene.restart({ ...this.cfg, carry: this.carryAtStart });
    else this.scene.restart({ ...this.cfg, level: next, carry: this.heroes.map((h) => h.carry()) });
  }

  toMenu(): void {
    music.stop();
    this.scene.stop('Hud');
    this.scene.start('Menu', { mode: this.mode, level: this.cfg.level });
  }

  // ---------------------------------------------------------------- HUD data

  statusLine(): string {
    const parts = [`World ${this.level.def.id} (${this.diff.label})`];
    for (const h of this.heroes) {
      if (h.kind === 'number') parts.push(`Number ${h.n}${h.numberFire ? ' + Fire' : ''}${h.starT > 0 ? ' ★' : ''}`);
      else parts.push(`Mario ${h.power === 'small' ? 'Small' : h.power === 'big' ? 'Big' : 'Big + Fire'}${h.starT > 0 ? ' ★' : ''}`);
    }
    if (this.mode === 'plumber' || this.keysHeld > 0) parts.push(`Keys: ${this.keysHeld}`);
    return parts.join('   ');
  }

  // ---------------------------------------------------------------- debug (dev builds only)

  private installDebug(): void {
    const api = {
      warp: (col: number) => {
        for (const h of this.heroes) {
          const r = this.groundRow(col);
          h.body.x = col * U + U / 2 - h.body.w / 2;
          h.body.y = (r > 0 ? r : 12) * U - h.body.h;
          h.body.vx = h.body.vy = 0;
          h.lastSafe = { x: h.body.cx, bottom: h.body.bottom };
        }
        const cam = this.cameras.main;
        cam.scrollX = Phaser.Math.Clamp(col * U - GAME_W / 3, 0, this.levelWidth - GAME_W);
      },
      setNumber: (n: number) => this.heroes.filter((h) => h.kind === 'number').forEach((h) => h.setNumber(n)),
      setPower: (p: 'small' | 'big' | 'fire') => this.heroes.filter((h) => h.kind === 'plumber').forEach((h) => h.setPower(p)),
      state: () => ({
        level: this.level.def.id,
        heroes: this.heroes.map((h) => ({ kind: h.kind, x: h.body.cx / U, y: h.body.bottom / U, n: h.n, power: h.power, state: h.state, ground: h.body.onGround })),
        score: this.score,
        coins: this.coins,
        time: this.timeLeft,
        keys: this.keysHeld,
        gates: this.gates.map((g) => ({ col: g.col, n: g.n, open: g.open, style: g.style })),
        bridges: this.bridges.map((b) => ({ col: b.signCol, n: b.n, built: b.built })),
        scales: this.scales.map((s) => ({ n: s.n, balanced: s.balanced })),
        paused: this.paused,
        finished: this.finished,
      }),
      scene: this,
    };
    (window as unknown as { __mn: typeof api }).__mn = api;
  }
}
