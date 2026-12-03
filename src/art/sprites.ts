/**
 * Procedurally generated pixel art for every character, item, puzzle piece, tile and backdrop.
 * All textures are drawn at 1 texture pixel per art pixel and displayed at PX (5x) scale.
 */

import Phaser from 'phaser';
import { NUMBER_COLORS, RAINBOW } from '../config';
import { layout } from '../heroes/numberLayout';
import { finish, frame, grid, hex, pixelText, pixelTextWidth, rect, shade, sheet, type Palette } from './pixel';

// ------------------------------------------------------------------ Mario

const MARIO_HEAD = [
  '....RRRR....',
  '..RRRRRRRR..',
  '.RRRRWWRRRR.',
  '.RRRRRRRRRRR',
  '..HHSSSKSS..',
  '.HHSSSSKSSS.',
  '.HSSSSSSSSSS',
  '..SSSHHHHHS.',
  '...SSSSSS...',
];

const SMALL_BODY: Record<string, string[]> = {
  stand: [
    '..RRBBBBRR..',
    '.RRBYBBYBRR.',
    '.SSBBBBBBSS.',
    '..BBBBBBBB..',
    '..BBB..BBB..',
    '.NNNN..NNNN.',
    '.NNNN..NNNN.',
  ],
  walk1: [
    '..RRBBBBRR..',
    '.RRBYBBYBRR.',
    '.SSBBBBBBSS.',
    '..BBBBBBBB..',
    '.BBB....BBB.',
    'NNNN....NNN.',
    'NNN......NNN',
  ],
  walk2: [
    '..RRBBBBRR..',
    '.RRBYBBYBRR.',
    '.SSBBBBBBSS.',
    '...BBBBBB...',
    '....BBBB....',
    '...NNNNNN...',
    '...NNNNNN...',
  ],
  jump: [
    '.SRRBBBBRRS.',
    'SSRBYBBYBRSS',
    '..BBBBBBBB..',
    '.BBBBBBBBBB.',
    'BBB.....BBB.',
    'NNN.....NNNN',
    'NN..........',
  ],
};

const BIG_TORSO = [
  '..RRRBBRRR..',
  '.RRRRBBRRRR.',
  'RRRRRBBRRRRR',
  'RRRRBBBBRRRR',
  'SSRBYBBYBRSS',
  'SSSBBBBBBSSS',
  'SS.BBBBBB.SS',
  '...BBBBBB...',
];

const BIG_LEGS: Record<string, string[]> = {
  stand: ['..BBBBBBBB..', '..BBBBBBBB..', '..BBB..BBB..', '..BBB..BBB..', '..BBB..BBB..', '.NNNN..NNNN.', 'NNNNN..NNNNN'],
  walk1: ['..BBBBBBBB..', '.BBBB..BBBB.', '.BBB....BBB.', 'BBB......BBB', 'BBB......BBB', 'NNNN....NNNN', 'NNN......NNN'],
  walk2: ['...BBBBBB...', '...BBBBBB...', '....BBBB....', '....BBBB....', '....BBBB....', '...NNNNNN...', '..NNNNNNNN..'],
  jump: ['..BBBBBBBB..', '.BBBB..BBBB.', 'BBB.....BBB.', 'BBB.....BBB.', 'NNN......NNN', 'NNN.......NN', '............'],
};

const MARIO_PAL: Record<'normal' | 'fire', Palette> = {
  normal: { R: '#e02818', W: '#ffffff', H: '#6b3a1a', S: '#ffc08a', K: '#1a1a2a', B: '#2850e0', Y: '#ffcc1a', N: '#6b3a1a' },
  fire: { R: '#ffffff', W: '#e02818', H: '#6b3a1a', S: '#ffc08a', K: '#1a1a2a', B: '#e02818', Y: '#ffcc1a', N: '#6b3a1a' },
};

export const MARIO_POSES = ['stand', 'walk1', 'walk2', 'jump'] as const;

function makeMario(scene: Phaser.Scene): void {
  const s = sheet(scene, 'mario', 12 * 8, 16 + 24);
  let i = 0;
  for (const pal of ['normal', 'fire'] as const) {
    for (const pose of MARIO_POSES) {
      const x = i * 12;
      grid(s.ctx, [...MARIO_HEAD, ...SMALL_BODY[pose]], MARIO_PAL[pal], x, 0);
      frame(s, `small-${pal}-${pose}`, x, 0, 12, 16);
      grid(s.ctx, [...MARIO_HEAD.slice(0, 9), ...BIG_TORSO, ...BIG_LEGS[pose]], MARIO_PAL[pal], x, 16);
      frame(s, `big-${pal}-${pose}`, x, 16, 12, 24);
      i++;
    }
  }
  finish(s);
}

// ------------------------------------------------------------------ Numberblocks

function blockColor(n: number, index: number): number {
  return n === 7 ? RAINBOW[index % RAINBOW.length] : NUMBER_COLORS[n];
}

function drawBlock(ctx: CanvasRenderingContext2D, x: number, y: number, bs: number, color: number, border: string): void {
  rect(ctx, x, y, bs, bs, border);
  rect(ctx, x + 1, y + 1, bs - 2, bs - 2, hex(color));
  // A tiny flat highlight stripe keeps blocks readable without lighting.
  rect(ctx, x + 1, y + 1, bs - 2, 1, shade(color, 1.12));
}

function drawFace(ctx: CanvasRenderingContext2D, n: number, fx: number, fy: number, fw: number, bs: number, blink: boolean): void {
  const dark = '#1a1a2a';
  const white = '#ffffff';
  const eyeY = fy + (bs >= 10 ? 2 : 1);
  if (n === 1) {
    const ex = fx + Math.floor(fw / 2) - 1;
    if (blink) rect(ctx, ex, eyeY + 2, 3, 1, dark);
    else {
      rect(ctx, ex, eyeY, 3, 3, white);
      rect(ctx, ex + 1, eyeY + 1, 1, 2, dark);
    }
  } else {
    const lx = fx + Math.round(fw * 0.25) - 1;
    const rx = fx + Math.round(fw * 0.75) - 1;
    for (const ex of [lx, rx]) {
      if (blink) rect(ctx, ex, eyeY + 2, 2, 1, dark);
      else {
        rect(ctx, ex, eyeY, 2, 3, white);
        rect(ctx, ex + 1, eyeY + 1, 1, 2, dark);
      }
    }
    if (n === 2) {
      const navy = '#1a2a6a';
      for (const ex of [lx, rx]) {
        rect(ctx, ex - 1, eyeY - 1, 4, 1, navy);
        rect(ctx, ex - 1, eyeY + 3, 4, 1, navy);
        rect(ctx, ex - 1, eyeY - 1, 1, 5, navy);
        rect(ctx, ex + 2, eyeY - 1, 1, 5, navy);
      }
      rect(ctx, lx + 2, eyeY, rx - lx - 2, 1, navy);
    }
  }
  // Smile, with a clear gap below the eyes.
  const mw = Math.max(3, Math.round(fw * 0.35));
  const mx = fx + Math.round((fw - mw) / 2);
  const my = fy + bs - (bs >= 10 ? 3 : 2);
  rect(ctx, mx + 1, my, mw - 2, 1, dark);
  rect(ctx, mx, my - 1, 1, 1, dark);
  rect(ctx, mx + mw - 1, my - 1, 1, 1, dark);
}

function makeNumberblocks(scene: Phaser.Scene): void {
  for (let n = 1; n <= 10; n++) {
    for (const flat of [false, true]) {
      const l = layout(n, flat);
      const w = l.cols * l.bs;
      const h = l.rows * l.bs;
      const s = sheet(scene, `nb-${n}-${flat ? 'f' : 's'}`, w * 2, h);
      for (let f = 0; f < 2; f++) {
        const ox = f * w;
        const border = n === 10 ? '#e8312a' : shade(blockColor(n, 0), 0.62);
        for (const c of l.cells) {
          const color = blockColor(n, c.index);
          const b = n === 10 ? '#e8312a' : n === 7 ? shade(color, 0.62) : border;
          drawBlock(s.ctx, ox + Math.round(c.col * l.bs), h - (c.row + 1) * l.bs, l.bs, color, b);
        }
        drawFace(s.ctx, n, ox + Math.round(l.face.col * l.bs), h - (l.face.row + 1) * l.bs, l.face.width * l.bs, l.bs, f === 1);
        frame(s, f === 0 ? 'open' : 'blink', ox, 0, w, h);
      }
      finish(s);
    }
  }
  // Single blocks in every colour (number bridges, menu art). Frame name = colour hex.
  const colors = [...new Set([...Object.values(NUMBER_COLORS), ...RAINBOW])];
  const s = sheet(scene, 'nblock', colors.length * 10, 10);
  colors.forEach((c, i) => {
    drawBlock(s.ctx, i * 10, 0, 10, c, c === 0xffffff ? '#e8312a' : shade(c, 0.62));
    frame(s, hex(c), i * 10, 0, 10, 10);
  });
  finish(s);
}

export function numberBlockColor(n: number, index: number): number {
  return blockColor(n, index);
}

// ------------------------------------------------------------------ Enemies

const WALKER = {
  a: [
    '......NNNN......',
    '....NNNNNNNN....',
    '...NNNNNNNNNN...',
    '..NNNNNNNNNNNN..',
    '.NNKKNNNNNNKKNN.',
    '.NNNKKNNNNKKNNN.',
    'NNNNWKNNNNKWNNNN',
    'NNNNWKNNNNKWNNNN',
    'NNNNNNNNNNNNNNNN',
    '.NNNNNNNNNNNNNN.',
    '....CCCCCCCC....',
    '...CCCCCCCCCC...',
    '...CCCCCCCCCC...',
    '..KKKCCCCCCC....',
    '.KKKKKK..KKKK...',
    '.KKKKK..KKKKKK..',
  ],
  b: [
    '......NNNN......',
    '....NNNNNNNN....',
    '...NNNNNNNNNN...',
    '..NNNNNNNNNNNN..',
    '.NNKKNNNNNNKKNN.',
    '.NNNKKNNNNKKNNN.',
    'NNNNWKNNNNKWNNNN',
    'NNNNWKNNNNKWNNNN',
    'NNNNNNNNNNNNNNNN',
    '.NNNNNNNNNNNNNN.',
    '....CCCCCCCC....',
    '...CCCCCCCCCC...',
    '...CCCCCCCCCC...',
    '....CCCCCCCKKK..',
    '...KKKK..KKKKKK.',
    '..KKKKKK..KKKKK.',
  ],
  flat: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '....NNNNNNNN....',
    '..NNNNNNNNNNNN..',
    '.NNKKKNNNNKKKNN.',
    'NNNNNNNNNNNNNNNN',
    '.NNNNNNNNNNNNNN.',
    '...CCCCCCCCCC...',
    '..KKKKK..KKKKK..',
    '..KKKKK..KKKKK..',
  ],
};
const WALKER_PAL: Palette = { N: '#a0522d', K: '#2a1a10', W: '#ffffff', C: '#f2d6a8' };

const CRAB = {
  a: [
    '................',
    '................',
    '.RR..........RR.',
    'RRRR........RRRR',
    'RR.R..W..W..R.RR',
    '.RRR..K..K..RRR.',
    '..RR.RRRRRR.RR..',
    '...RRRRRRRRRR...',
    '..RRRRRRRRRRRR..',
    '.RRRRRRRRRRRRRR.',
    '.RRRRKRRRRKRRRR.',
    '..RRRRKKKKRRRR..',
    '...RRRRRRRRRR...',
    '..R..R....R..R..',
    '.R..R......R..R.',
    'R..R........R..R',
  ],
  b: [
    '................',
    '................',
    '.RR..........RR.',
    'RRRR........RRRR',
    'RR.R..W..W..R.RR',
    '.RRR..K..K..RRR.',
    '..RR.RRRRRR.RR..',
    '...RRRRRRRRRR...',
    '..RRRRRRRRRRRR..',
    '.RRRRRRRRRRRRRR.',
    '.RRRRKRRRRKRRRR.',
    '..RRRRKKKKRRRR..',
    '...RRRRRRRRRR...',
    '...R..R..R..R...',
    '..R..R....R..R..',
    '..R.R......R.R..',
  ],
  flat: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.RR..........RR.',
    'RRRR........RRRR',
    '.RRRRRRRRRRRRRR.',
    'RRRRKKRRRRKKRRRR',
    '.RRRRRRRRRRRRRR.',
    'R.R.R.R..R.R.R.R',
    '................',
  ],
};
const CRAB_PAL: Palette = { R: '#e8503a', K: '#5a1a10', W: '#ffffff' };

function spikyGrid(frameB: boolean): string[] {
  return [
    '..S....S....S...',
    '..SS..SSS..SS...',
    '.PPPPPPPPPPPPP..',
    'PPPPPPPPPPPPPPP.',
    'PPWWPPPPPPPWWPPS',
    'PPWKPPPPPPPWKPPS',
    'PPPPPPPPPPPPPPP.',
    'PPPPPPPPPPPPPPP.',
    'PPPPPPPPPPPPPPPS',
    'PPPPPPPPPPPPPPPS',
    'PPPPPPPPPPPPPPP.',
    '.PPPPPPPPPPPPP..',
    '..PPPPPPPPPPP...',
    frameB ? '..FF.....FF....' : '...FF...FF.....',
    frameB ? '.FFF....FFF....' : '..FFF..FFF.....',
    '................',
  ];
}
const SPIKY_PAL: Palette = { P: '#8a3fc7', S: '#f2f2f2', W: '#ffffff', K: '#1a1a2a', F: '#4a1a6a' };

function urchinGrid(frameB: boolean): string[] {
  const s = frameB ? 'S' : '.';
  const t = frameB ? '.' : 'S';
  return [
    `${s}......S......${t}.`,
    `.${s}....SSS....${t}..`,
    '..S..PPPPP..S...',
    '...PPPPPPPPP....',
    `${t}.PPPPPPPPPPP.${s}.`,
    'SSPPWWPPPWWPPSS.',
    '..PPWKPPPWKPP...',
    '.PPPPPPPPPPPPP..',
    '.PPPPPPPPPPPPP..',
    'SSPPPPPPPPPPPSS.',
    '..PPPPPPPPPPP...',
    `${s}..PPPPPPPPP..${t}.`,
    '...PPPPPPPPP....',
    '..S..PPPPP..S...',
    `.${t}....SSS....${s}..`,
    `${t}......S......${s}.`,
  ];
}
const URCHIN_PAL: Palette = { P: '#5a2a8a', S: '#c8a0ff', W: '#ffffff', K: '#1a1a2a' };

function makeEnemies(scene: Phaser.Scene): void {
  const s = sheet(scene, 'enemies', 16 * 10, 16);
  const put = (name: string, rows: string[], pal: Palette, i: number, label = false) => {
    grid(s.ctx, rows, pal, i * 16, 0);
    if (label) pixelText(s.ctx, '/2', i * 16 + 4, 7, '#ffffff');
    frame(s, name, i * 16, 0, 16, 16);
  };
  put('walker-a', WALKER.a, WALKER_PAL, 0);
  put('walker-b', WALKER.b, WALKER_PAL, 1);
  put('walker-flat', WALKER.flat, WALKER_PAL, 2);
  put('crab-a', CRAB.a, CRAB_PAL, 3);
  put('crab-b', CRAB.b, CRAB_PAL, 4);
  put('crab-flat', CRAB.flat, CRAB_PAL, 5);
  put('spiky-a', spikyGrid(false), SPIKY_PAL, 6, true);
  put('spiky-b', spikyGrid(true), SPIKY_PAL, 7, true);
  put('urchin-a', urchinGrid(false), URCHIN_PAL, 8, true);
  put('urchin-b', urchinGrid(true), URCHIN_PAL, 9, true);
  finish(s);
}

// ------------------------------------------------------------------ Items and puzzle pieces

const QBLOCK = [
  'KYYYYYYYYYYYYYYK',
  'YOYYYYYYYYYYYYOY',
  'YYYYYWWWWWYYYYYY',
  'YYYYWWKKKWWYYYYY',
  'YYYYWWKYYWWKYYYY',
  'YYYYYKKYYWWKYYYY',
  'YYYYYYYYWWKKYYYY',
  'YYYYYYYWWKKYYYYY',
  'YYYYYYYWWKYYYYYY',
  'YYYYYYYYKKYYYYYY',
  'YYYYYYYWWYYYYYYY',
  'YYYYYYYWWKYYYYYY',
  'YYYYYYYYKKYYYYYY',
  'YOYYYYYYYYYYYYOY',
  'YYYYYYYYYYYYYYYY',
  'KKKKKKKKKKKKKKKK',
];

function blockFrame(ctx: CanvasRenderingContext2D, x: number, fill: string, edge: string, rivet: string): void {
  rect(ctx, x, 0, 16, 16, edge);
  rect(ctx, x + 1, 1, 14, 14, fill);
  for (const [rx, ry] of [[2, 2], [13, 2], [2, 13], [13, 13]]) rect(ctx, x + rx, ry, 1, 1, rivet);
}

function makeItems(scene: Phaser.Scene): void {
  const names: string[] = [];
  const W = 16;
  const s = sheet(scene, 'items', W * 48, 16);
  let i = 0;
  const next = (name: string) => {
    names.push(name);
    return i++ * W;
  };
  const ctx = s.ctx;

  // Coins (spinning)
  for (const [k, w] of [[0, 8], [1, 6], [2, 2], [3, 6]] as const) {
    const x = next(`coin${k}`) + (16 - w) / 2;
    rect(ctx, x, 2, w, 12, '#b8860b');
    if (w > 2) rect(ctx, x + 1, 3, w - 2, 10, '#ffcc1a');
    if (w > 4) rect(ctx, x + Math.floor(w / 2) - 1, 5, 2, 6, '#fff2a0');
  }
  // ? blocks (shimmer frames) and used block
  for (let k = 0; k < 3; k++) {
    const x = next(`q${k}`);
    const yel = ['#ffcc1a', '#ffd84a', '#f2b400'][k];
    grid(ctx, QBLOCK, { Y: yel, K: '#8a5a10', O: '#8a5a10', W: '#ffffff' }, x, 0);
  }
  {
    const x = next('qused');
    blockFrame(ctx, x, '#a0662a', '#5a3a1a', '#5a3a1a');
  }
  // Brick
  {
    const x = next('brick');
    rect(ctx, x, 0, 16, 16, '#5a2a10');
    for (let r = 0; r < 4; r++) {
      const off = r % 2 === 0 ? 0 : 4;
      for (let c = -1; c < 3; c++) {
        const bx = x + off + c * 8;
        const left = Math.max(x, bx);
        const right = Math.min(x + 16, bx + 7);
        if (right > left) rect(ctx, left, r * 4, right - left, 3, '#c0582a');
      }
    }
  }
  // Mushroom
  grid(ctx, [
    '.....RRRRRR.....',
    '...RRWWRRRRRR...',
    '..RRWWWWRRWWRR..',
    '.RRRWWWWRWWWWRR.',
    '.RRRRWWRRWWWWRR.',
    'RRWWRRRRRRWWRRRR',
    'RWWWWRRRRRRRRWWR',
    'RWWWWRRRRRRRWWWR',
    'RRWWRRRRRRRRWWRR',
    '.RRRRRRRRRRRRRR.',
    '...CCCCCCCCCC...',
    '..CCCKCCCCKCCC..',
    '..CCCKCCCCKCCC..',
    '..CCCCCCCCCCCC..',
    '...CCCCCCCCCC...',
    '....CCCCCCCC....',
  ], { R: '#e02818', W: '#ffffff', C: '#f2d6a8', K: '#1a1a2a' }, next('mushroom'), 0);
  // Fire flower (2 frames)
  for (let k = 0; k < 2; k++) {
    const pal = k === 0
      ? { O: '#ff7a1a', Y: '#ffe14a', R: '#e02818', G: '#2fb83a', K: '#1a1a2a' }
      : { O: '#ffe14a', Y: '#ff7a1a', R: '#ff3a3a', G: '#2fb83a', K: '#1a1a2a' };
    grid(ctx, [
      '....OOOOOOOO....',
      '..OOYYYYYYYYOO..',
      '.OYYRRRRRRRRYYO.',
      'OYYRRKRRRRKRRYYO',
      'OYYRRKRRRRKRRYYO',
      '.OYYRRRRRRRRYYO.',
      '..OOYYYYYYYYOO..',
      '....OOOOOOOO....',
      '.......GG.......',
      '.GGG...GG...GGG.',
      '.GGGG..GG..GGGG.',
      '..GGGG.GG.GGGG..',
      '...GGGGGGGGGG...',
      '.....GGGGGG.....',
      '.......GG.......',
      '.......GG.......',
    ], pal, next(`flower${k}`), 0);
  }
  // Star (2 frames)
  for (let k = 0; k < 2; k++) {
    grid(ctx, [
      '.......YY.......',
      '......YYYY......',
      '......YYYY......',
      '.....YYYYYY.....',
      'YYYYYYYYYYYYYYYY',
      '.YYYYYYYYYYYYYY.',
      '..YYYYKYYKYYYY..',
      '...YYYKYYKYYY...',
      '....YYYYYYYY....',
      '....YYYYYYYY....',
      '...YYYYYYYYYY...',
      '...YYYYYYYYYY...',
      '..YYYYY..YYYYY..',
      '..YYYY....YYYY..',
      '.YYY........YYY.',
      '.Y............Y.',
    ], { Y: k === 0 ? '#ffe14a' : '#fff6b0', K: '#1a1a2a' }, next(`star${k}`), 0);
  }
  // Clock (+30 s)
  grid(ctx, [
    '...KK......KK...',
    '..KRRK....KRRK..',
    '...KRRRRRRRRK...',
    '...RRWWWWWWRR...',
    '..RWWWWKWWWWWR..',
    '.RWWWWWKWWWWWWR.',
    '.RWWWWWKWWWWWWR.',
    '.RWWWWWKKKKWWWR.',
    '.RWWWWWWWWWWWWR.',
    '.RWWWWWWWWWWWWR.',
    '..RWWWWWWWWWWR..',
    '...RRWWWWWWRR...',
    '....RRRRRRRR....',
    '...KK......KK...',
    '................',
    '................',
  ], { R: '#e8503a', W: '#ffffff', K: '#1a1a2a' }, next('clock'), 0);
  // Number pickups: rounded gems with a pixel label
  const pick = (name: string, label: string, fill: string, edge: string) => {
    const x = next(name);
    rect(ctx, x + 2, 1, 12, 14, edge);
    rect(ctx, x + 1, 2, 14, 12, edge);
    rect(ctx, x + 3, 2, 10, 12, fill);
    rect(ctx, x + 2, 3, 12, 10, fill);
    rect(ctx, x + 3, 3, 4, 1, '#ffffff');
    pixelText(ctx, label, x + Math.round((16 - pixelTextWidth(label)) / 2), 6, '#ffffff');
  };
  pick('pick+1', '+1', '#2fb83a', '#1a6a20');
  pick('pick+2', '+2', '#1d7cf2', '#0a3a8a');
  pick('pickx2', 'x2', '#b04fd7', '#5a1a7a');
  // Fireball (2 frames)
  for (let k = 0; k < 2; k++) {
    const x = next(`fireball${k}`);
    grid(ctx, k === 0
      ? ['..OOOO..', '.OYYYYO.', 'OYYWWYYO', 'OYWWWWYO', 'OYWWWWYO', 'OYYWWYYO', '.OYYYYO.', '..OOOO..']
      : ['...OO...', '.OOYYOO.', '.OYWWYO.', 'OYWWWWYO', 'OYWWWWYO', '.OYWWYO.', '.OOYYOO.', '...OO...'],
    { O: '#e8503a', Y: '#ffb41a', W: '#fff6b0' }, x + 4, 4);
  }
  // Key
  grid(ctx, [
    '....YYYY........',
    '...YKKKKY.......',
    '..YK....KY......',
    '..YK....KY......',
    '...YKKKKY.......',
    '....YYYY........',
    '.....YY.........',
    '.....YY.........',
    '.....YY.........',
    '.....YYYY.......',
    '.....YY.........',
    '.....YYYYY......',
    '.....YY.........',
    '................',
    '................',
    '................',
  ], { Y: '#ffcc1a', K: '#b8860b' }, next('key') + 3, 1);
  // Spring (Mario's version of a pad) - up and squashed
  {
    let x = next('spring');
    rect(ctx, x, 8, 16, 3, '#e02818');
    rect(ctx, x + 1, 8, 14, 1, '#ff7a6a');
    for (let k = 0; k < 2; k++) {
      rect(ctx, x + 3, 11 + k * 2, 10, 1, '#c0c0c8');
      rect(ctx, x + 4, 12 + k * 2, 8, 1, '#80808a');
    }
    rect(ctx, x + 1, 15, 14, 1, '#5a5a66');
    x = next('springDown');
    rect(ctx, x, 12, 16, 3, '#e02818');
    rect(ctx, x + 3, 15, 10, 1, '#80808a');
  }
  // +1 / -1 pads (raised and flush)
  const pad = (name: string, label: string, fill: string, edge: string, h: number) => {
    const x = next(name);
    const top = 16 - h;
    rect(ctx, x, top, 16, h, edge);
    rect(ctx, x + 1, top + 1, 14, h - 2, fill);
    pixelText(ctx, label, x + Math.round((16 - pixelTextWidth(label)) / 2), top + Math.round((h - 5) / 2), '#ffffff');
  };
  pad('pad+', '+1', '#2fb83a', '#1a6a20', 7);
  pad('pad-', '-1', '#e8503a', '#8a2a1a', 7);
  pad('pad+flat', '+1', '#2fb83a', '#1a6a20', 7);
  pad('pad-flat', '-1', '#e8503a', '#8a2a1a', 7);
  // Bridge switches (bumped from below)
  const sw = (name: string, label: string, fill: string, edge: string) => {
    const x = next(name);
    blockFrame(ctx, x, fill, edge, edge);
    pixelText(ctx, label, x + 6, 5, '#ffffff', 1);
    rect(ctx, x + 3, 7, 3, 1, '#ffffff');
    rect(ctx, x + 10, 7, 3, 1, '#ffffff');
  };
  sw('switchGreen', '>', '#2fb83a', '#1a6a20');
  sw('switchRed', '<', '#e8503a', '#8a2a1a');
  // Checkpoint flags
  for (const [name, c] of [['checkRed', '#e8503a'], ['checkGreen', '#2fb83a']] as const) {
    const x = next(name);
    grid(ctx, [
      'FFFFFFFFFF',
      'FFFFFFFFF.',
      'FFFFFFFF..',
      'FFFFFFF...',
      'FFFFFF....',
      'FFFFF.....',
      'FFFF......',
      'FFF.......',
    ], { F: c }, x + 2, 1);
  }
  // Stone for the scale
  grid(ctx, ['................', '................', '................', '................', '................', '................', '................',
    '................', '................', '.....GGGGGG.....', '...GGHHHGGGGG...', '..GGHGGGGGGGGG..', '..GGGGGGGGGGGG..', '..GGGGGGGGGGKG..', '...GGGGGGGGKK...', '....KKKKKKKK....'],
  { G: '#9a9aa6', H: '#d0d0da', K: '#5a5a66' }, next('stone'), 0);
  // Lift piece and wooden plank (Mario's bridge)
  {
    let x = next('lift');
    rect(ctx, x, 0, 16, 8, '#8a4a10');
    rect(ctx, x, 1, 16, 6, '#ff9a2a');
    rect(ctx, x, 1, 16, 1, '#ffd08a');
    rect(ctx, x + 3, 3, 2, 2, '#8a4a10');
    rect(ctx, x + 11, 3, 2, 2, '#8a4a10');
    x = next('plank');
    rect(ctx, x, 0, 16, 16, '#6b3a1a');
    rect(ctx, x + 1, 1, 14, 14, '#c08040');
    rect(ctx, x + 1, 5, 14, 1, '#8a5020');
    rect(ctx, x + 1, 10, 14, 1, '#8a5020');
  }
  // Gate bars, stone wall and door
  {
    let x = next('bars');
    for (let k = 0; k < 4; k++) {
      rect(ctx, x + 1 + k * 4, 0, 2, 16, '#5a5a66');
      rect(ctx, x + 1 + k * 4, 0, 1, 16, '#9a9aa6');
    }
    rect(ctx, x, 7, 16, 2, '#4a4a56');
    x = next('wall');
    rect(ctx, x, 0, 16, 16, '#4a4a56');
    rect(ctx, x + 1, 1, 6, 6, '#7a7a86');
    rect(ctx, x + 9, 1, 6, 6, '#7a7a86');
    rect(ctx, x + 1, 9, 14, 6, '#7a7a86');
    x = next('doorTop');
    rect(ctx, x, 0, 16, 16, '#4a2a10');
    rect(ctx, x + 1, 1, 14, 15, '#8a5020');
    rect(ctx, x + 1, 1, 14, 2, '#6b3a1a');
    rect(ctx, x + 7, 3, 2, 13, '#6b3a1a');
    x = next('doorBottom');
    rect(ctx, x, 0, 16, 16, '#4a2a10');
    rect(ctx, x + 1, 0, 14, 16, '#8a5020');
    rect(ctx, x + 7, 0, 2, 16, '#6b3a1a');
    rect(ctx, x + 3, 3, 4, 4, '#ffcc1a');
    rect(ctx, x + 4, 4, 2, 1, '#1a1a2a');
    rect(ctx, x + 4, 5, 1, 2, '#1a1a2a');
  }
  // Brick bits, small bubble, sparkle
  {
    let x = next('bit');
    rect(ctx, x + 4, 4, 6, 6, '#5a2a10');
    rect(ctx, x + 5, 5, 4, 4, '#c0582a');
    x = next('sparkle');
    rect(ctx, x + 7, 2, 2, 12, '#ffffff');
    rect(ctx, x + 2, 7, 12, 2, '#ffffff');
    rect(ctx, x + 5, 5, 6, 6, '#fff6b0');
    x = next('bubbleSmall');
    rect(ctx, x + 5, 4, 6, 8, '#bfe8ff');
    rect(ctx, x + 4, 5, 8, 6, '#bfe8ff');
    rect(ctx, x + 6, 5, 4, 6, '#3a7ac0');
    rect(ctx, x + 5, 6, 6, 4, '#3a7ac0');
    rect(ctx, x + 6, 5, 2, 1, '#ffffff');
  }
  // Pixel icons for the stars on level cards: a red cap and a red block (lit and unlit)
  for (const lit of [true, false]) {
    const c = lit ? '#e02818' : '#8a8a96';
    const e = lit ? '#ffffff' : '#c0c0c8';
    grid(ctx, [
      '................',
      '................',
      '................',
      '.....CCCCCC.....',
      '...CCCCCCCCCC...',
      '..CCCCEEECCCCC..',
      '..CCCEEEEECCCC..',
      '.CCCCCEEECCCCCC.',
      '.CCCCCCCCCCCCCCC',
      '.CCCCCCCCCCCCCCC',
      '..........CCCCCC',
      '................',
    ], { C: c, E: e }, next(lit ? 'capOn' : 'capOff'), 2);
    const x = next(lit ? 'blockOn' : 'blockOff');
    rect(ctx, x + 3, 3, 10, 10, lit ? '#8a1a10' : '#6a6a76');
    rect(ctx, x + 4, 4, 8, 8, c);
    rect(ctx, x + 6, 6, 1, 2, lit ? '#1a1a2a' : '#4a4a56');
    rect(ctx, x + 9, 6, 1, 2, lit ? '#1a1a2a' : '#4a4a56');
    rect(ctx, x + 6, 10, 4, 1, lit ? '#1a1a2a' : '#4a4a56');
  }
  names.forEach((n, k) => frame(s, n, k * W, 0, W, 16));
  finish(s);
}

// ------------------------------------------------------------------ Tiles

export type Theme = 'hills' | 'sunset' | 'castle' | 'sky' | 'reef' | 'meadow';

interface TileColors {
  top: string;
  topEdge: string;
  fill: string;
  fillDot: string;
  block: string;
  blockEdge: string;
  pipe: string;
  pipeDark: string;
  pipeLight: string;
}

const TILE_COLORS: Record<Theme, TileColors> = {
  hills: { top: '#4cc23a', topEdge: '#2a8a20', fill: '#c0783a', fillDot: '#8a5020', block: '#d8a070', blockEdge: '#8a5020', pipe: '#2fb83a', pipeDark: '#1a6a20', pipeLight: '#8aee7a' },
  meadow: { top: '#5ad04a', topEdge: '#2a8a20', fill: '#d0884a', fillDot: '#9a6030', block: '#e0b080', blockEdge: '#9a6030', pipe: '#ff7ab0', pipeDark: '#b03a70', pipeLight: '#ffc0dc' },
  sunset: { top: '#8ab83a', topEdge: '#4a7a1a', fill: '#b05a3a', fillDot: '#7a3a20', block: '#e09060', blockEdge: '#7a3a20', pipe: '#3aa08a', pipeDark: '#1a5a4a', pipeLight: '#8ae0c8' },
  castle: { top: '#7a7a86', topEdge: '#4a4a56', fill: '#5a5a66', fillDot: '#3a3a46', block: '#8a8a96', blockEdge: '#3a3a46', pipe: '#6a6a7a', pipeDark: '#3a3a46', pipeLight: '#a0a0b0' },
  sky: { top: '#ffffff', topEdge: '#c8e0ff', fill: '#e8f2ff', fillDot: '#c8dcf8', block: '#fff2a0', blockEdge: '#d0b040', pipe: '#ff9ad0', pipeDark: '#c05a90', pipeLight: '#ffd0ea' },
  reef: { top: '#f2dca0', topEdge: '#c0a060', fill: '#d8bc80', fillDot: '#b09050', block: '#ff8a7a', blockEdge: '#b04a3a', pipe: '#3ac0b0', pipeDark: '#1a6a60', pipeLight: '#9af0e0' },
};

export const TILE = { TOP: 0, FILL: 1, BLOCK: 2, PIPE_TL: 3, PIPE_TR: 4, PIPE_L: 5, PIPE_R: 6, LAVA_TOP: 7, LAVA: 8 } as const;

function makeTiles(scene: Phaser.Scene, theme: Theme): void {
  const c = TILE_COLORS[theme];
  const s = sheet(scene, `tiles-${theme}`, 16 * 9, 16);
  const ctx = s.ctx;
  const dots = (x: number, color: string, seed: number) => {
    for (let k = 0; k < 5; k++) {
      const dx = (seed * 7 + k * 5) % 14;
      const dy = (seed * 3 + k * 7) % 12;
      rect(ctx, x + 1 + dx, 3 + dy, 2, 1, color);
    }
  };
  // 0 top
  rect(ctx, 0, 0, 16, 16, c.fill);
  dots(0, c.fillDot, 1);
  if (theme === 'castle') {
    rect(ctx, 0, 0, 16, 16, c.top);
    rect(ctx, 0, 0, 16, 1, c.topEdge);
    rect(ctx, 0, 7, 16, 1, c.topEdge);
    rect(ctx, 7, 0, 1, 7, c.topEdge);
    rect(ctx, 3, 8, 1, 8, c.topEdge);
    rect(ctx, 11, 8, 1, 8, c.topEdge);
    rect(ctx, 0, 15, 16, 1, c.topEdge);
  } else if (theme === 'sky') {
    rect(ctx, 0, 0, 16, 16, c.fill);
    rect(ctx, 0, 2, 16, 6, c.top);
    for (const bx of [1, 6, 11]) rect(ctx, bx, 0, 4, 3, c.top);
    rect(ctx, 0, 8, 16, 1, c.topEdge);
  } else {
    rect(ctx, 0, 0, 16, 5, c.top);
    rect(ctx, 0, 5, 16, 1, c.topEdge);
    for (const bx of [2, 8, 13]) rect(ctx, bx, 5, 2, 2, c.top);
  }
  // 1 fill
  rect(ctx, 16, 0, 16, 16, c.fill);
  if (theme === 'castle') {
    rect(ctx, 16, 0, 16, 1, c.fillDot);
    rect(ctx, 16, 8, 16, 1, c.fillDot);
    rect(ctx, 16 + 7, 0, 1, 8, c.fillDot);
    rect(ctx, 16 + 3, 8, 1, 8, c.fillDot);
    rect(ctx, 16 + 11, 8, 1, 8, c.fillDot);
  } else dots(16, c.fillDot, 2);
  // 2 block (stairs / hard block)
  rect(ctx, 32, 0, 16, 16, c.blockEdge);
  rect(ctx, 33, 1, 14, 14, c.block);
  rect(ctx, 33, 1, 14, 1, '#ffffff');
  rect(ctx, 33, 1, 1, 14, 'rgba(255,255,255,0.5)');
  // 3-6 pipe
  const pipeBody = (x: number, left: boolean) => {
    rect(ctx, x, 0, 16, 16, c.pipe);
    if (left) {
      rect(ctx, x + 2, 0, 1, 16, c.pipeDark);
      rect(ctx, x + 4, 0, 3, 16, c.pipeLight);
    } else {
      rect(ctx, x + 10, 0, 4, 16, c.pipeDark);
      rect(ctx, x + 13, 0, 1, 16, '#000000');
    }
    if (left) rect(ctx, x + 2, 0, 1, 16, '#000000');
  };
  const pipeTop = (x: number, left: boolean) => {
    rect(ctx, x, 0, 16, 16, c.pipe);
    rect(ctx, x, 0, 16, 1, '#000000');
    rect(ctx, x, 15, 16, 1, '#000000');
    if (left) {
      rect(ctx, x, 0, 1, 16, '#000000');
      rect(ctx, x + 2, 1, 3, 14, c.pipeLight);
    } else {
      rect(ctx, x + 15, 0, 1, 16, '#000000');
      rect(ctx, x + 10, 1, 4, 14, c.pipeDark);
    }
  };
  pipeTop(48, true);
  pipeTop(64, false);
  pipeBody(80, true);
  pipeBody(96, false);
  // 7-8 lava
  rect(ctx, 112, 0, 16, 16, '#e8503a');
  for (let k = 0; k < 4; k++) rect(ctx, 112 + k * 4, k % 2 ? 2 : 0, 3, 3, '#ffb41a');
  rect(ctx, 112, 6, 16, 2, '#ff7a1a');
  rect(ctx, 128, 0, 16, 16, '#c8301a');
  rect(ctx, 131, 4, 3, 2, '#e8503a');
  rect(ctx, 138, 10, 3, 2, '#e8503a');
  for (let k = 0; k < 9; k++) frame(s, String(k), k * 16, 0, 16, 16);
  finish(s);
}

// ------------------------------------------------------------------ Castles and decorations

export type CastleStyle = 'classic' | 'sunset' | 'gold' | 'sky' | 'shell' | 'pink';

const CASTLE_COLORS: Record<CastleStyle, { wall: string; mortar: string; roof: string; door: string; flag: string }> = {
  classic: { wall: '#c0703a', mortar: '#7a3a1a', roof: '#c0703a', door: '#1a1a2a', flag: '#e02818' },
  sunset: { wall: '#d08a5a', mortar: '#7a3a2a', roof: '#a04a3a', door: '#1a1a2a', flag: '#ffcc1a' },
  gold: { wall: '#8a8a96', mortar: '#4a4a56', roof: '#ffcc1a', door: '#ffcc1a', flag: '#e8503a' },
  sky: { wall: '#ffffff', mortar: '#a8c8f0', roof: '#5b9bf0', door: '#3a5aa0', flag: '#ff7ad9' },
  shell: { wall: '#ffb0c8', mortar: '#c06080', roof: '#ff7aa0', door: '#5a1a3a', flag: '#3ac0b0' },
  pink: { wall: '#ff9ad0', mortar: '#c05a90', roof: '#ff5aa8', door: '#5a1a3a', flag: '#ffe14a' },
};

function makeCastle(scene: Phaser.Scene, style: CastleStyle): void {
  const c = CASTLE_COLORS[style];
  // Back (wall + door hole) and front (wall with the door opening cut out) so heroes can walk "inside".
  const W = 80;
  const H = 80;
  const s = sheet(scene, `castle-${style}`, W * 2, H);
  const ctx = s.ctx;
  for (let f = 0; f < 2; f++) {
    const ox = f * W;
    const bricks = (x: number, y: number, w: number, h: number) => {
      rect(ctx, ox + x, y, w, h, c.wall);
      for (let r = 0; r < h; r += 4) {
        rect(ctx, ox + x, y + r, w, 1, c.mortar);
        for (let k = (r / 4) % 2 ? 2 : 6; k < w; k += 8) rect(ctx, ox + x + k, y + r, 1, 4, c.mortar);
      }
    };
    // Tower
    bricks(24, 8, 32, 28);
    for (let k = 0; k < 4; k++) bricks(24 + k * 9, 2, 5, 6);
    rect(ctx, ox + 33, 16, 5, 8, '#1a1a2a');
    rect(ctx, ox + 43, 16, 5, 8, '#1a1a2a');
    // Main body
    bricks(4, 36, 72, 44);
    for (let k = 0; k < 8; k++) bricks(4 + k * 9, 30, 5, 6);
    // Roof stripe
    rect(ctx, ox + 4, 36, 72, 2, c.roof);
    // Flag
    rect(ctx, ox + 39, 0, 1, 2, '#5a5a66');
    if (f === 0) {
      // Back: dark doorway
      rect(ctx, ox + 30, 52, 20, 28, c.door);
      rect(ctx, ox + 32, 50, 16, 2, c.door);
      rect(ctx, ox + 34, 48, 12, 2, c.door);
    } else {
      // Front: same wall but with the doorway transparent
      ctx.clearRect(ox + 30, 52, 20, 28);
      ctx.clearRect(ox + 32, 50, 16, 2);
      ctx.clearRect(ox + 34, 48, 12, 2);
    }
  }
  frame(s, 'back', 0, 0, W, H);
  frame(s, 'front', W, 0, W, H);
  finish(s);
}

function makeDecor(scene: Phaser.Scene): void {
  const s = sheet(scene, 'decor', 256, 64);
  const ctx = s.ctx;
  // cloud 32x16 at (0,0)
  grid(ctx, [
    '..........WWWW..................',
    '........WWWWWWWW................',
    '...WWW.WWWWWWWWWW...............',
    '..WWWWWWWWWWWWWWWW..WWWW........',
    '.WWWWWWWWWWWWWWWWWWWWWWWWW......',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWW....',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW..',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW.',
    'BWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWB',
    '.BBWWWWWWWWWWWWWWWWWWWWWWWWWWBB.',
    '...BBBBBBBBBBBBBBBBBBBBBBBBBB...',
  ], { W: '#ffffff', B: '#d8e8ff' }, 0, 2);
  frame(s, 'cloud', 0, 0, 32, 16);
  // bush 32x10 at (32,0)
  grid(ctx, [
    '.......GGGG.......GGGG..........',
    '.....GGGGGGGG...GGGGGGGG........',
    '...GGGGGGGGGGGGGGGGGGGGGGG......',
    '..GGGGLGGGGGGGGGGGLGGGGGGGG.....',
    '.GGGGGGGGGGGGGGGGGGGGGGGGGGGG...',
    'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGG..',
    'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG.',
  ], { G: '#3aa82a', L: '#8aee7a' }, 32, 3);
  frame(s, 'bush', 32, 0, 32, 10);
  // torch 8x16 (2 frames) at (64,0)
  for (let f = 0; f < 2; f++) {
    const ox = 64 + f * 8;
    grid(ctx, f === 0
      ? ['...Y....', '..YOY...', '..YOOY..', '.YOROY..', '.YORRY..', '..YOY...', '..BBB...', '...B....', '...B....', '...B....', '...B....', '...B....']
      : ['....Y...', '...YOY..', '..YOOY..', '..YORY..', '.YORRY..', '..YOY...', '..BBB...', '...B....', '...B....', '...B....', '...B....', '...B....'],
    { Y: '#ffe14a', O: '#ff9a1a', R: '#e8503a', B: '#6b3a1a' }, ox, 2);
    frame(s, `torch${f}`, ox, 0, 8, 16);
  }
  // seaweed 8x32 (2 frames) at (80,0)
  for (let f = 0; f < 2; f++) {
    const ox = 80 + f * 8;
    for (let y = 0; y < 32; y++) {
      const sway = Math.round(Math.sin((y + f * 4) / 4) * 1.5);
      rect(ctx, ox + 3 + sway, y, 2, 1, y % 6 < 3 ? '#2fb83a' : '#1a8a2a');
    }
    frame(s, `weed${f}`, ox, 0, 8, 32);
  }
  // flagpole ball, pole piece, big flag
  rect(ctx, 96, 0, 6, 6, '#1a6a20');
  rect(ctx, 97, 1, 4, 4, '#2fb83a');
  rect(ctx, 98, 1, 1, 1, '#8aee7a');
  frame(s, 'poleBall', 96, 0, 6, 6);
  rect(ctx, 104, 0, 2, 16, '#a0a0b0');
  rect(ctx, 104, 0, 1, 16, '#e0e0e8');
  frame(s, 'pole', 104, 0, 2, 16);
  grid(ctx, [
    'GGGGGGGGGGGGGGGG',
    '.GGGGGGGGGGGGGGG',
    '..GGGWWWWWGGGGGG',
    '...GGWWRWWGGGGGG',
    '....GWWWWWGGGGGG',
    '.....GGGGGGGGGGG',
    '......GGGGGGGGGG',
    '.......GGGGGGGGG',
    '........GGGGGGGG',
    '.........GGGGGGG',
    '..........GGGGGG',
    '...........GGGGG',
  ], { G: '#2fb83a', W: '#ffffff', R: '#e02818' }, 108, 0, true);
  frame(s, 'flag', 108, 0, 16, 12);
  // hill silhouettes 128x48 at (128, 0) (tileable horizontally)
  for (let x = 0; x < 128; x++) {
    const h = 14 + Math.round(10 * Math.sin((x / 128) * Math.PI * 2) + 6 * Math.sin((x / 128) * Math.PI * 6));
    rect(ctx, 128 + x, 48 - h - 8, 1, h + 8, '#ffffff');
  }
  frame(s, 'hills', 128, 0, 128, 48);
  // throne 16x24 at (0,32)
  grid(ctx, [
    '..YY........YY..',
    '..YRY......YRY..',
    '..YRRYYYYYYRRY..',
    '..YRRRRRRRRRRY..',
    '..YRRRRRRRRRRY..',
    '..YRRRRRRRRRRY..',
    '..YRRRRRRRRRRY..',
    '..YRRRRRRRRRRY..',
    '..YYYYYYYYYYYY..',
    '.YYYYYYYYYYYYYY.',
    '.YRRRRRRRRRRRRY.',
    '.YYYYYYYYYYYYYY.',
    '..YY........YY..',
    '..YY........YY..',
    '..YY........YY..',
    '.YYYY......YYYY.',
  ], { Y: '#ffcc1a', R: '#c0283a' }, 0, 32);
  frame(s, 'throne', 0, 32, 16, 16);
  // rainbow arc 64x32 at (16,32): six bands, red on the outside
  const bands = ['#e8312a', '#f7941d', '#ffd21f', '#3cb44b', '#29a8e0', '#8a4fc7'];
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 64; x++) {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32);
      const k = Math.floor((31.5 - d) / 2.5);
      if (k >= 0 && k < bands.length) rect(ctx, 16 + x, 32 + y, 1, 1, bands[k]);
    }
  }
  frame(s, 'rainbow', 16, 32, 64, 32);
  finish(s);
}

export function generateAll(scene: Phaser.Scene): void {
  makeMario(scene);
  makeNumberblocks(scene);
  makeEnemies(scene);
  makeItems(scene);
  for (const t of Object.keys(TILE_COLORS) as Theme[]) makeTiles(scene, t);
  for (const c of Object.keys(CASTLE_COLORS) as CastleStyle[]) makeCastle(scene, c);
  makeDecor(scene);
}
