/**
 * Local saved data (PRD section 11): stars, top-3 scores, difficulty, touch-button mode and mute.
 * Everything is stored in localStorage under the PRD's keys, prefixed so other pages on the same
 * origin (e.g. other GitHub Pages projects) never clash. A cloud store can replace this later.
 */

import type { Difficulty } from '../config';

const PREFIX = 'mnb:';

export type HeroKind = 'plumber' | 'number';
export type PlayMode = HeroKind | 'coop';
export type TouchMode = 'auto' | 'on' | 'off';

export interface ScoreEntry {
  score: number;
  hero: PlayMode;
  seconds: number;
  date: string;
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(PREFIX + key, value);
  } catch {
    // Private mode or storage full: the game still works, it just won't remember.
  }
}

function scoreKey(world: string, diff: Difficulty, mode: PlayMode): string {
  // Co-op keeps its own team top 3.
  return `hs_${world}_${diff}${mode === 'coop' ? '_team' : ''}`;
}

export const save = {
  hasStar(world: string, hero: HeroKind): boolean {
    return read(`star_${world}_${hero}`) === '1';
  },
  setStar(world: string, hero: HeroKind): boolean {
    const had = this.hasStar(world, hero);
    write(`star_${world}_${hero}`, '1');
    return !had;
  },

  topScores(world: string, diff: Difficulty, mode: PlayMode): ScoreEntry[] {
    try {
      const raw = read(scoreKey(world, diff, mode));
      const list = raw ? (JSON.parse(raw) as ScoreEntry[]) : [];
      return Array.isArray(list) ? list.slice(0, 3) : [];
    } catch {
      return [];
    }
  },
  /** Adds a score and returns its rank (0-based) in the top 3, or -1 if it didn't make it. */
  submitScore(world: string, diff: Difficulty, mode: PlayMode, entry: ScoreEntry): number {
    const list = [...this.topScores(world, diff, mode), entry].sort((a, b) => b.score - a.score || a.seconds - b.seconds);
    const top = list.slice(0, 3);
    write(scoreKey(world, diff, mode), JSON.stringify(top));
    return top.indexOf(entry);
  },
  bestScore(world: string, diff: Difficulty, mode: PlayMode): number | null {
    const top = this.topScores(world, diff, mode);
    return top.length ? top[0].score : null;
  },

  get difficulty(): Difficulty {
    const d = read('difficulty');
    return d === 'easy' || d === 'medium' || d === 'hard' ? d : 'easy';
  },
  set difficulty(d: Difficulty) {
    write('difficulty', d);
  },

  get touchButtons(): TouchMode {
    const t = read('touchButtons');
    return t === 'on' || t === 'off' ? t : 'auto';
  },
  set touchButtons(t: TouchMode) {
    write('touchButtons', t);
  },

  get muted(): boolean {
    return read('muted') === '1';
  },
  set muted(m: boolean) {
    write('muted', m ? '1' : '0');
  },
};
