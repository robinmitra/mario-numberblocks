/**
 * Tiny synthesised sound effects (no audio files needed yet).
 * Browsers only allow audio after a user gesture, so call `unlock()` from an input handler.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function unlock(): void {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    // Audio is a nice-to-have; never let it break the game.
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', delay = 0, slideTo?: number, vol = 1): void {
  if (!ctx || !master || ctx.state !== 'running') return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(0.5 * vol, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export const sfx = {
  jump: () => tone(300, 0.18, 'square', 0, 620, 0.6),
  stomp: () => tone(220, 0.15, 'triangle', 0, 90),
  split: () => {
    tone(500, 0.08, 'square', 0, 900, 0.5);
    tone(700, 0.1, 'square', 0.06, 1200, 0.5);
  },
  collect: () => {
    tone(988, 0.08, 'square', 0, undefined, 0.5);
    tone(1319, 0.2, 'square', 0.07, undefined, 0.5);
  },
  boop: () => tone(180, 0.12, 'sine', 0, 140),
  bubble: () => tone(400, 0.25, 'sine', 0, 1200, 0.7),
  join: () => {
    tone(523, 0.1, 'triangle');
    tone(784, 0.15, 'triangle', 0.08);
  },
  leave: () => tone(500, 0.15, 'triangle', 0, 250),
  doorOpen: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', i * 0.1)),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, 'square', i * 0.12, undefined, 0.6)),
  chime: () => tone(PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)], 0.35, 'sine'),
  giggle: () => [900, 1100, 950, 1200].forEach((f, i) => tone(f, 0.07, 'sine', i * 0.06, undefined, 0.6)),
};

export function audioRunning(): boolean {
  return !!ctx && ctx.state === 'running';
}
