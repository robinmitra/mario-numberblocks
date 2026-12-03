/**
 * All sound is synthesised with Web Audio (square/triangle waves and short envelopes), so there
 * are no audio files. Browsers only allow audio after a user gesture: call `unlock()` from one.
 *
 * - Sound effects (PRD 13)
 * - Counting chimes: rising marimba-like note per block added, falling boop per block removed
 * - Music: an original 8-bar loop per level (lead + arpeggiated bass + hi-hat), ducked to 25%
 *   while a chime plays, and ~20% faster when the clock is low
 * - Mute (saved)
 */

import { save } from './save';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let duckBus: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = save.muted;
const muteListeners: Array<(m: boolean) => void> = [];

export function unlock(): void {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.6;
      sfxBus.connect(master);
      duckBus = ctx.createGain();
      duckBus.gain.value = 1;
      duckBus.connect(master);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.32;
      musicBus.connect(duckBus);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    // Audio is a nice-to-have; never let it break the game.
  }
}

export function audioRunning(): boolean {
  return !!ctx && ctx.state === 'running';
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(m: boolean): void {
  muted = m;
  save.muted = m;
  if (ctx && master) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.02);
  for (const fn of muteListeners) fn(m);
}

export function onMuteChange(fn: (m: boolean) => void): void {
  muteListeners.push(fn);
}

function ready(): boolean {
  return !!ctx && ctx.state === 'running';
}

interface ToneOpts {
  type?: OscillatorType;
  delay?: number;
  slideTo?: number;
  vol?: number;
  attack?: number;
  dest?: AudioNode | null;
}

function tone(freq: number, dur: number, o: ToneOpts = {}): void {
  if (!ready() || !ctx) return;
  const t0 = ctx.currentTime + (o.delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(freq, t0);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
  const vol = 0.35 * (o.vol ?? 1);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack ?? 0.008));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(o.dest ?? sfxBus!);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur: number, o: { delay?: number; vol?: number; highpass?: number; dest?: AudioNode | null } = {}): void {
  if (!ready() || !ctx || !noiseBuf) return;
  const t0 = ctx.currentTime + (o.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = o.highpass ?? 1000;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.3 * (o.vol ?? 1), t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(o.dest ?? sfxBus!);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

// Major scale from C5: block 1 = C5 ... block 10 = E6. Bigger numbers sound higher.
const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
const noteForBlock = (n: number) => 523.25 * Math.pow(2, MAJOR[Math.max(0, Math.min(11, n - 1))] / 12);

export const sfx = {
  jump: () => tone(330, 0.16, { slideTo: 660, vol: 0.5 }),
  swim: () => tone(260, 0.18, { type: 'triangle', slideTo: 420, vol: 0.6 }),
  coin: () => {
    tone(988, 0.07, { vol: 0.45 });
    tone(1319, 0.22, { delay: 0.06, vol: 0.45 });
  },
  powerUp: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.09, { delay: i * 0.06, vol: 0.45 })),
  fire: () => [392, 523, 784, 1047].forEach((f, i) => tone(f, 0.08, { delay: i * 0.05, type: 'triangle' })),
  star: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.08, { delay: i * 0.04, vol: 0.4 })),
  hurt: () => tone(500, 0.35, { slideTo: 140, vol: 0.55 }),
  stomp: () => tone(260, 0.12, { type: 'triangle', slideTo: 90, vol: 0.9 }),
  kick: () => {
    tone(160, 0.1, { type: 'triangle', slideTo: 60 });
    noise(0.06, { highpass: 2000, vol: 0.5 });
  },
  bump: () => tone(130, 0.09, { type: 'triangle', slideTo: 90, vol: 0.9 }),
  brickBreak: () => {
    noise(0.25, { highpass: 600, vol: 0.8 });
    tone(180, 0.15, { type: 'triangle', slideTo: 60 });
  },
  fireball: () => tone(880, 0.06, { slideTo: 440, vol: 0.4 }),
  itemAppear: () => tone(392, 0.3, { slideTo: 784, vol: 0.4 }),
  die: () => [494, 466, 440, 415, 392].forEach((f, i) => tone(f, 0.14, { delay: i * 0.12, vol: 0.5 })),
  checkpoint: () => [523, 784, 1047].forEach((f, i) => tone(f, 0.12, { delay: i * 0.09, type: 'triangle' })),
  flagpole: () => tone(1200, 0.9, { slideTo: 300, vol: 0.45, type: 'triangle' }),
  fanfare: () => {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    notes.forEach((f, i) => tone(f, i === notes.length - 1 ? 0.7 : 0.14, { delay: i * 0.13, vol: 0.5 }));
    [262, 330, 392, 523].forEach((f, i) => tone(f, 0.35, { delay: i * 0.25, type: 'triangle' }));
  },
  tick: () => tone(1760, 0.03, { vol: 0.25 }),
  spring: () => tone(220, 0.25, { type: 'triangle', slideTo: 880 }),
  bubble: () => tone(400, 0.3, { type: 'sine', slideTo: 1200, vol: 0.7 }),
  gate: () => {
    noise(0.5, { highpass: 300, vol: 0.4 });
    tone(110, 0.5, { type: 'triangle', slideTo: 220 });
  },
  key: () => [1047, 1319, 1568].forEach((f, i) => tone(f, 0.1, { delay: i * 0.06, type: 'triangle' })),
  locked: () => tone(140, 0.2, { type: 'square', vol: 0.4 }),
  hurry: () => [880, 880, 1175].forEach((f, i) => tone(f, 0.12, { delay: i * 0.15, vol: 0.5 })),
  menuConfirm: () => {
    tone(784, 0.12, { type: 'triangle' });
    tone(1175, 0.25, { delay: 0.08, type: 'triangle' });
  },
  pause: () => tone(660, 0.1, { type: 'triangle' }),
  /** One rising marimba-like note for block `n` (grow). */
  chime: (n: number) => {
    const f = noteForBlock(n);
    tone(f, 0.45, { type: 'sine', vol: 0.9, attack: 0.004 });
    tone(f * 4, 0.12, { type: 'sine', vol: 0.25, attack: 0.002 });
    tone(f * 2, 0.2, { type: 'triangle', vol: 0.25, attack: 0.004 });
  },
  /** One lower, falling boop for block `n` (shrink). */
  boop: (n: number) => {
    const f = noteForBlock(n) / 2;
    tone(f, 0.22, { type: 'sine', slideTo: f * 0.7, vol: 0.9 });
  },
  /** Two-bell sparkle (after counting, and for solving a puzzle). */
  sparkle: () => {
    tone(1568, 0.5, { type: 'sine', vol: 0.5, attack: 0.003 });
    tone(2093, 0.6, { type: 'sine', vol: 0.45, delay: 0.1, attack: 0.003 });
    tone(3136, 0.3, { type: 'sine', vol: 0.15, delay: 0.1, attack: 0.003 });
  },
};

/** Drop the music to 25% for `seconds` (used while counting chimes play). */
export function duckMusic(seconds: number): void {
  if (!ctx || !duckBus) return;
  const t = ctx.currentTime;
  duckBus.gain.cancelScheduledValues(t);
  duckBus.gain.setTargetAtTime(0.25, t, 0.03);
  duckBus.gain.setTargetAtTime(1, t + seconds, 0.15);
}

// ---------------------------------------------------------------- music

export interface Song {
  lead: OscillatorType;
  /** Seconds per step (8 steps per bar). */
  step: number;
  /** 8 chords, one per bar. */
  chords: string[];
  /** 8 bars x 8 tokens: note name, '.' hold, '-' rest. */
  bars: string[];
  hat: boolean;
}

export const SONGS: Record<string, Song> = {
  greenHills: {
    lead: 'square', step: 0.2, hat: true,
    chords: ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'C'],
    bars: [
      'E5 . G5 . C6 . G5 E5',
      'F5 . A5 . C6 . A5 F5',
      'G5 . B5 G5 D5 . G5 .',
      'E5 G5 C6 . G5 . - -',
      'A5 . C6 . E6 . C6 A5',
      'F5 A5 C6 A5 G5 F5 E5 D5',
      'D5 . G5 . B5 . D6 .',
      'C6 . G5 . E5 . C5 .',
    ],
  },
  sunsetHills: {
    lead: 'triangle', step: 0.25, hat: false,
    chords: ['F', 'Dm', 'Bb', 'C', 'F', 'Am', 'Bb', 'C'],
    bars: [
      'A4 . . C5 . . F5 .',
      'D5 . . F5 . . A5 .',
      'Bb4 . D5 . F5 . D5 .',
      'C5 . E5 . G5 . . -',
      'A4 . C5 . F5 . A5 .',
      'E5 . . C5 . . A4 .',
      'D5 . F5 . Bb5 . A5 G5',
      'G5 . . E5 . . C5 .',
    ],
  },
  numberCastle: {
    lead: 'square', step: 0.21, hat: true,
    chords: ['Am', 'Am', 'F', 'E', 'Am', 'Dm', 'E', 'Am'],
    bars: [
      'A4 - A4 C5 E5 - E5 .',
      'A5 . G5 . E5 . C5 .',
      'F5 - F5 A5 C6 . A5 F5',
      'E5 . G#5 . B5 . . -',
      'A5 - A5 G5 E5 - C5 .',
      'D5 . F5 . A5 . F5 D5',
      'E5 . G#5 . B5 . E6 .',
      'A5 . E5 . A4 . - -',
    ],
  },
  skyIslands: {
    lead: 'triangle', step: 0.17, hat: true,
    chords: ['G', 'Em', 'C', 'D', 'G', 'Bm', 'C', 'D'],
    bars: [
      'B5 . D6 . G6 . D6 B5',
      'G5 . B5 . E6 . B5 G5',
      'E6 . C6 . G5 . C6 .',
      'F#5 . A5 . D6 . . -',
      'G6 . F#6 . D6 . B5 .',
      'F#5 . B5 . D6 . F#6 .',
      'E6 . C6 . A5 . G5 .',
      'F#5 . A5 . C6 . A5 .',
    ],
  },
  coralReef: {
    lead: 'triangle', step: 0.27, hat: false,
    chords: ['D', 'Bm', 'G', 'A', 'D', 'F#m', 'G', 'A'],
    bars: [
      'F#5 . . . A5 . . .',
      'D5 . . F#5 . . B5 .',
      'B5 . A5 . G5 . . .',
      'E5 . . . C#5 . . -',
      'F#5 . A5 . D6 . . .',
      'C#6 . . A5 . . F#5 .',
      'G5 . B5 . D6 . B5 .',
      'A5 . . . E5 . . -',
    ],
  },
};

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function noteFreq(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return 440;
  let semis = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  semis += (parseInt(m[3], 10) + 1) * 12;
  return 440 * Math.pow(2, (semis - 69) / 12);
}

/** Bass arpeggio for one bar (8 steps) of a chord such as "Am" or "F#m" or "Bb". */
function bassBar(chord: string): number[] {
  const m = /^([A-G])([#b]?)(m?)$/.exec(chord)!;
  const root = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const third = m[3] ? 3 : 4;
  const base = 36 + 12 + root; // octave 3
  const midi = [0, third, 7, 12, 7, third, 0, 7].map((s) => base + s);
  return midi.map((n) => 440 * Math.pow(2, (n - 69) / 12));
}

interface CompiledNote {
  step: number;
  freq: number;
  len: number;
}

function compile(song: Song): { lead: CompiledNote[]; bass: number[] } {
  const tokens = song.bars.flatMap((b) => b.trim().split(/\s+/));
  const lead: CompiledNote[] = [];
  tokens.forEach((t, i) => {
    if (t === '.' && lead.length) {
      const last = lead[lead.length - 1];
      if (last.step + last.len === i) last.len++;
    } else if (t !== '-' && t !== '.') {
      lead.push({ step: i, freq: noteFreq(t), len: 1 });
    }
  });
  return { lead, bass: song.chords.flatMap(bassBar) };
}

class MusicPlayer {
  private song: Song | null = null;
  private compiled: ReturnType<typeof compile> | null = null;
  private timer: number | null = null;
  private nextStep = 0;
  private nextTime = 0;
  private tempo = 1;

  play(name: string): void {
    const song = SONGS[name];
    if (!song) return;
    if (this.song === song && this.timer !== null) return;
    this.stop();
    this.song = song;
    this.compiled = compile(song);
    this.nextStep = 0;
    this.nextTime = 0;
    this.tempo = 1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.song = null;
  }

  /** 1 = normal, 1.2 = "hurry up". */
  setTempo(t: number): void {
    this.tempo = t;
  }

  private schedule(): void {
    if (!ready() || !ctx || !this.song || !this.compiled || !musicBus) return;
    const step = this.song.step / this.tempo;
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.15) {
      const i = this.nextStep % 64;
      const delay = this.nextTime - ctx.currentTime;
      const note = this.compiled.lead.find((n) => n.step === i);
      if (note) tone(note.freq, note.len * step * 0.95, { type: this.song.lead, delay, vol: 0.55, dest: musicBus });
      tone(this.compiled.bass[i], step * 0.9, { type: 'triangle', delay, vol: 0.7, dest: musicBus });
      if (this.song.hat && i % 2 === 1) noise(0.04, { delay, vol: 0.18, highpass: 7000, dest: musicBus });
      this.nextStep++;
      this.nextTime += step;
    }
  }
}

export const music = new MusicPlayer();
