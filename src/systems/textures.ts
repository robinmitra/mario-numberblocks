/**
 * All placeholder art is drawn in code with the Canvas 2D API, so the prototype needs no image files.
 * Every character here is an original design. Swap any texture for real artwork later by loading an
 * image with the same key.
 */
import Phaser from 'phaser';
import { MAX_NUMBLING, NUMBLING_COLORS, SLOT_COLORS, TILE, GAME_W, GAME_H } from '../config';

type Ctx = CanvasRenderingContext2D;

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

function shade(color: string, amount: number): string {
  // amount -1..1: negative darkens, positive lightens.
  const c = Phaser.Display.Color.HexStringToColor(color);
  const t = amount < 0 ? 0 : 255;
  const p = Math.abs(amount);
  const r = Math.round((t - c.red) * p + c.red);
  const g = Math.round((t - c.green) * p + c.green);
  const b = Math.round((t - c.blue) * p + c.blue);
  return `rgb(${r},${g},${b})`;
}

function canvas(scene: Phaser.Scene, key: string, w: number, h: number): { tex: Phaser.Textures.CanvasTexture; ctx: Ctx } {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) throw new Error(`Could not create texture ${key}`);
  return { tex, ctx: tex.context };
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starPath(ctx: Ctx, cx: number, cy: number, outer: number, inner: number, points = 5): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ---------------------------------------------------------------------------------------------
// Hero: a round little explorer in a star cap. One texture per player slot, four animation frames.
// ---------------------------------------------------------------------------------------------
export const HERO_FRAME_W = 32;
export const HERO_FRAME_H = 44;
const HERO_POSES = ['idle', 'walk1', 'walk2', 'jump'] as const;
export type HeroPose = (typeof HERO_POSES)[number];

function drawHero(ctx: Ctx, ox: number, color: string, pose: HeroPose): void {
  const dark = shade(color, -0.35);
  const skin = '#ffd6a5';
  const pants = '#2b2d42';
  const shoe = '#6b4226';
  ctx.save();
  ctx.translate(ox, 0);

  // Legs and shoes.
  const legs: Array<[number, number]> =
    pose === 'walk1' ? [[12, 7], [16, -3]] : pose === 'walk2' ? [[8, -3], [20, 7]] : pose === 'jump' ? [[7, -2], [19, 4]] : [[9, 0], [18, 0]];
  legs.forEach(([lx], i) => {
    const lift = pose === 'jump' ? (i === 0 ? 4 : 1) : 0;
    ctx.fillStyle = pants;
    ctx.fillRect(lx, 33 - lift, 6, 7);
    ctx.fillStyle = shoe;
    roundRect(ctx, lx - 1, 39 - lift, 9, 5, 2);
    ctx.fill();
  });

  // Body (hoodie).
  ctx.fillStyle = color;
  roundRect(ctx, 6, 20, 20, 16, 6);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Star badge on the chest.
  ctx.fillStyle = '#fff3b0';
  starPath(ctx, 16, 28, 4.5, 2);
  ctx.fill();

  // Hands.
  ctx.fillStyle = skin;
  if (pose === 'jump') {
    ctx.beginPath(); ctx.arc(27, 17, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5, 27, 3, 0, Math.PI * 2); ctx.fill();
  } else {
    const swing = pose === 'walk1' ? 2 : pose === 'walk2' ? -2 : 0;
    ctx.beginPath(); ctx.arc(5, 29 + swing, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(27, 29 - swing, 3, 0, Math.PI * 2); ctx.fill();
  }

  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(16, 14, 10, 0, Math.PI * 2); ctx.fill();
  // Rosy cheek.
  ctx.fillStyle = 'rgba(255,120,120,0.45)';
  ctx.beginPath(); ctx.arc(22, 18, 2.5, 0, Math.PI * 2); ctx.fill();
  // Eyes.
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath(); ctx.ellipse(18, 13, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(23.5, 13, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(18, 11.5, 1, 1);
  ctx.fillRect(23.5, 11.5, 1, 1);
  // Smile.
  ctx.strokeStyle = '#7a3b2e';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(20.5, 17, 3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

  // Cap: dome + brim + star.
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(16, 11, 10.5, Math.PI, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = dark;
  roundRect(ctx, 14, 9, 17, 3.5, 1.5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  starPath(ctx, 14, 5.5, 3.5, 1.5);
  ctx.fill();

  ctx.restore();
}

function makeHeroes(scene: Phaser.Scene): void {
  SLOT_COLORS.forEach((c, slot) => {
    const key = `hero-${slot}`;
    const { tex, ctx } = canvas(scene, key, HERO_FRAME_W * HERO_POSES.length, HERO_FRAME_H);
    HERO_POSES.forEach((pose, i) => {
      drawHero(ctx, i * HERO_FRAME_W, hex(c), pose);
      tex.add(pose, 0, i * HERO_FRAME_W, 0, HERO_FRAME_W, HERO_FRAME_H);
    });
    tex.refresh();
    scene.anims.create({
      key: `${key}-walk`,
      frames: [{ key, frame: 'walk1' }, { key, frame: 'idle' }, { key, frame: 'walk2' }, { key, frame: 'idle' }],
      frameRate: 12,
      repeat: -1,
    });
  });
}

// ---------------------------------------------------------------------------------------------
// Numblings: friendly number creatures made of N stacked cubes, with their number on a belly badge.
// ---------------------------------------------------------------------------------------------
export const CUBE = 24;
const NUMBLING_PAD = 3;
const NUMBLING_FEET = 5;

export function numblingSize(n: number): { w: number; h: number } {
  return { w: CUBE + NUMBLING_PAD * 2, h: CUBE * n + NUMBLING_FEET };
}

function drawNumbling(ctx: Ctx, n: number, blink: boolean): void {
  const color = NUMBLING_COLORS[n] ?? '#cccccc';
  const { w, h } = numblingSize(n);
  const x = NUMBLING_PAD;
  const bottom = h - NUMBLING_FEET;

  // Feet.
  ctx.fillStyle = shade(color, -0.5);
  ctx.beginPath(); ctx.ellipse(x + 6, bottom + 1, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + CUBE - 6, bottom + 1, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();

  for (let i = 0; i < n; i++) {
    const y = bottom - CUBE * (i + 1);
    ctx.fillStyle = color;
    roundRect(ctx, x, y, CUBE, CUBE, 4);
    ctx.fill();
    ctx.fillStyle = shade(color, 0.35);
    roundRect(ctx, x + 3, y + 2, CUBE - 6, 4, 2);
    ctx.fill();
    ctx.strokeStyle = shade(color, -0.4);
    ctx.lineWidth = 2;
    roundRect(ctx, x + 1, y + 1, CUBE - 2, CUBE - 2, 4);
    ctx.stroke();
  }

  // Face on the top cube.
  const top = bottom - CUBE * n;
  const eyeY = top + (n === 1 ? 8 : 10);
  if (blink) {
    ctx.strokeStyle = '#1b1b1b';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 5, eyeY); ctx.lineTo(x + 10, eyeY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 14, eyeY); ctx.lineTo(x + 19, eyeY); ctx.stroke();
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x + 7.5, eyeY, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 16.5, eyeY, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1b1b';
    ctx.beginPath(); ctx.arc(x + 8.5, eyeY + 0.5, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 17.5, eyeY + 0.5, 2, 0, Math.PI * 2); ctx.fill();
  }
  if (n > 1) {
    ctx.strokeStyle = '#3a1f1f';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x + 12, top + 15, 3.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }

  // Number badge on the bottom cube (smaller for a single cube so the face still fits).
  const badgeY = n === 1 ? bottom - 6 : bottom - CUBE / 2;
  const r = n === 1 ? 5.5 : 8;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x + CUBE / 2, badgeY, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.font = `bold ${n === 1 ? 10 : 14}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), x + CUBE / 2, badgeY + 1);
  void w;
}

function makeNumblings(scene: Phaser.Scene): void {
  for (let n = 1; n <= MAX_NUMBLING; n++) {
    const { w, h } = numblingSize(n);
    const key = `numbling-${n}`;
    const { tex, ctx } = canvas(scene, key, w * 2, h);
    drawNumbling(ctx, n, false);
    ctx.save();
    ctx.translate(w, 0);
    drawNumbling(ctx, n, true);
    ctx.restore();
    tex.add('open', 0, 0, 0, w, h);
    tex.add('blink', 0, w, 0, w, h);
    tex.refresh();
  }
}

// ---------------------------------------------------------------------------------------------
// Buddy: a floating star friend for the littlest player. Cannot fall, cannot fail.
// ---------------------------------------------------------------------------------------------
function makeBuddies(scene: Phaser.Scene): void {
  SLOT_COLORS.forEach((c, slot) => {
    const key = `buddy-${slot}`;
    const S = 44;
    const { tex, ctx } = canvas(scene, key, S * 2, S);
    for (let f = 0; f < 2; f++) {
      const cx = f * S + S / 2;
      const cy = S / 2 + 1;
      ctx.fillStyle = '#ffe066';
      starPath(ctx, cx, cy, 20, 10);
      ctx.fill();
      ctx.strokeStyle = hex(c);
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.fillStyle = '#1b1b1b';
      if (f === 0) {
        ctx.beginPath(); ctx.arc(cx - 4, cy - 1, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + 4, cy - 1, 2.2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillRect(cx - 6, cy - 1, 4, 1.5);
        ctx.fillRect(cx + 2, cy - 1, 4, 1.5);
      }
      ctx.fillStyle = 'rgba(255,110,110,0.6)';
      ctx.beginPath(); ctx.arc(cx - 7, cy + 3, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 7, cy + 3, 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a3b2e';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, cy + 2, 2.5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
      tex.add(f === 0 ? 'open' : 'blink', 0, f * S, 0, S, S);
    }
    tex.refresh();
  });
}

// ---------------------------------------------------------------------------------------------
// Pickups, effects, door, tiles, background.
// ---------------------------------------------------------------------------------------------
function makeSmallThings(scene: Phaser.Scene): void {
  {
    const { tex, ctx } = canvas(scene, 'star', 26, 26);
    ctx.fillStyle = '#ffd60a';
    starPath(ctx, 13, 14, 12, 5.5);
    ctx.fill();
    ctx.strokeStyle = '#e85d04';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(10, 10, 2, 3, -0.5, 0, Math.PI * 2); ctx.fill();
    tex.refresh();
  }
  {
    const { tex, ctx } = canvas(scene, 'spark', 12, 12);
    const g = ctx.createRadialGradient(6, 6, 0, 6, 6, 6);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 12, 12);
    tex.refresh();
  }
  {
    const { tex, ctx } = canvas(scene, 'bubble', 60, 60);
    ctx.fillStyle = 'rgba(173,232,244,0.35)';
    ctx.beginPath(); ctx.arc(30, 30, 28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(20, 18, 6, 3.5, -0.6, 0, Math.PI * 2); ctx.fill();
    tex.refresh();
  }
  {
    const { tex, ctx } = canvas(scene, 'cloud', 130, 56);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    [[30, 34, 20], [55, 24, 24], [85, 28, 22], [105, 36, 16], [65, 38, 18]].forEach(([x, y, r]) => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
    tex.refresh();
  }
}

export const DOOR_W = 64;
export const DOOR_H = 96;

function makeDoor(scene: Phaser.Scene): void {
  const { tex, ctx } = canvas(scene, 'door', DOOR_W * 2, DOOR_H);
  for (let f = 0; f < 2; f++) {
    const ox = f * DOOR_W;
    // Stone frame with an arch.
    ctx.fillStyle = '#8d99ae';
    ctx.beginPath();
    ctx.moveTo(ox + 2, DOOR_H);
    ctx.lineTo(ox + 2, 30);
    ctx.arc(ox + DOOR_W / 2, 30, DOOR_W / 2 - 2, Math.PI, 0);
    ctx.lineTo(ox + DOOR_W - 2, DOOR_H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5c677d';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Opening.
    ctx.beginPath();
    ctx.moveTo(ox + 10, DOOR_H);
    ctx.lineTo(ox + 10, 32);
    ctx.arc(ox + DOOR_W / 2, 32, DOOR_W / 2 - 10, Math.PI, 0);
    ctx.lineTo(ox + DOOR_W - 10, DOOR_H);
    ctx.closePath();
    if (f === 0) {
      ctx.fillStyle = '#9c6644';
      ctx.fill();
      ctx.strokeStyle = '#7f5539';
      ctx.lineWidth = 2;
      for (let px = ox + 21; px < ox + DOOR_W - 12; px += 11) {
        ctx.beginPath(); ctx.moveTo(px, 14); ctx.lineTo(px, DOOR_H); ctx.stroke();
      }
      ctx.fillStyle = '#ffd60a';
      ctx.beginPath(); ctx.arc(ox + DOOR_W - 18, 64, 3.5, 0, Math.PI * 2); ctx.fill();
    } else {
      const g = ctx.createLinearGradient(0, 20, 0, DOOR_H);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(1, '#ffb703');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.fillStyle = '#fff';
      starPath(ctx, ox + DOOR_W / 2, 56, 12, 5);
      ctx.fill();
    }
    tex.add(f === 0 ? 'closed' : 'open', 0, ox, 0, DOOR_W, DOOR_H);
  }
  tex.refresh();
}

/** Tile indices in the generated tileset. */
export const TILES = { GRASS: 0, DIRT: 1, BRICK: 2, STONE: 3 } as const;

function makeTiles(scene: Phaser.Scene): void {
  const { tex, ctx } = canvas(scene, 'tiles', TILE * 4, TILE);
  const T = TILE;
  // Dirt base for GRASS and DIRT.
  for (const i of [TILES.GRASS, TILES.DIRT]) {
    const ox = i * T;
    ctx.fillStyle = '#c47a3c';
    ctx.fillRect(ox, 0, T, T);
    ctx.fillStyle = '#a8612a';
    [[5, 8], [18, 6], [24, 18], [9, 22], [15, 14]].forEach(([x, y]) => {
      ctx.beginPath(); ctx.arc(ox + x, y, 2, 0, Math.PI * 2); ctx.fill();
    });
  }
  // Grass top.
  {
    const ox = TILES.GRASS * T;
    ctx.fillStyle = '#57cc99';
    ctx.fillRect(ox, 0, T, 9);
    ctx.beginPath();
    for (let x = 0; x <= T; x += 5) ctx.arc(ox + x + 2.5, 9, 2.5, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#80ed99';
    ctx.fillRect(ox, 0, T, 3);
  }
  // Brick.
  {
    const ox = TILES.BRICK * T;
    ctx.fillStyle = '#e07a5f';
    ctx.fillRect(ox, 0, T, T);
    ctx.strokeStyle = '#9b4a35';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 1, 1, T - 2, T - 2);
    ctx.beginPath();
    ctx.moveTo(ox, T / 2); ctx.lineTo(ox + T, T / 2);
    ctx.moveTo(ox + T / 2, 0); ctx.lineTo(ox + T / 2, T / 2);
    ctx.moveTo(ox + T / 4, T / 2); ctx.lineTo(ox + T / 4, T);
    ctx.moveTo(ox + (3 * T) / 4, T / 2); ctx.lineTo(ox + (3 * T) / 4, T);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(ox + 2, 2, T - 4, 3);
  }
  // Stone block.
  {
    const ox = TILES.STONE * T;
    ctx.fillStyle = '#adb5bd';
    ctx.fillRect(ox, 0, T, T);
    ctx.fillStyle = '#ced4da';
    ctx.fillRect(ox, 0, T, 4);
    ctx.fillRect(ox, 0, 4, T);
    ctx.fillStyle = '#6c757d';
    ctx.fillRect(ox, T - 4, T, 4);
    ctx.fillRect(ox + T - 4, 0, 4, T);
  }
  tex.refresh();
}

function makeBackground(scene: Phaser.Scene): void {
  {
    const { tex, ctx } = canvas(scene, 'sky', GAME_W, GAME_H);
    const g = ctx.createLinearGradient(0, 0, 0, GAME_H);
    g.addColorStop(0, '#74c0fc');
    g.addColorStop(1, '#e3fafc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, GAME_W, GAME_H);
    tex.refresh();
  }
  // Hills that tile seamlessly every 960px (all wave periods divide 960).
  const hills = (key: string, color: string, base: number, waves: Array<[number, number, number]>) => {
    const H = 260;
    const { tex, ctx } = canvas(scene, key, GAME_W, H);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= GAME_W; x += 4) {
      let y = base;
      for (const [amp, period, phase] of waves) y += amp * Math.sin((x / period) * Math.PI * 2 + phase);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(GAME_W, H);
    ctx.closePath();
    ctx.fill();
    tex.refresh();
  };
  hills('hills-far', '#b7e4c7', 120, [[40, 480, 0], [18, 240, 1]]);
  hills('hills-near', '#74c69d', 150, [[30, 320, 2], [14, 160, 0.5]]);
}

export function generateTextures(scene: Phaser.Scene): void {
  makeHeroes(scene);
  makeNumblings(scene);
  makeBuddies(scene);
  makeSmallThings(scene);
  makeDoor(scene);
  makeTiles(scene);
  makeBackground(scene);
}
