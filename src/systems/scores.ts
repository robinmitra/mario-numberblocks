/**
 * High score storage.
 *
 * Everything goes through the async `ScoreStore` interface so a cloud backend (e.g. Supabase or
 * Firebase) can replace the local implementation later without touching game code.
 */

export interface ScoreEntry {
  level: string;
  score: number;
  stars: number;
  timeSec: number;
  players: string[];
  date: string; // ISO timestamp
}

export interface ScoreStore {
  top(level: string, limit?: number): Promise<ScoreEntry[]>;
  submit(entry: ScoreEntry): Promise<{ rank: number }>;
}

const KEY = 'numberhop.scores.v1';

export class LocalScoreStore implements ScoreStore {
  private read(): ScoreEntry[] {
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? (parsed as ScoreEntry[]) : [];
    } catch {
      return [];
    }
  }

  private write(entries: ScoreEntry[]): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(entries));
    } catch {
      // Private browsing / storage full: scores just won't persist.
    }
  }

  async top(level: string, limit = 5): Promise<ScoreEntry[]> {
    return this.read()
      .filter((e) => e.level === level)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  async submit(entry: ScoreEntry): Promise<{ rank: number }> {
    const all = this.read();
    all.push(entry);
    // Keep the best 50 per level.
    const byLevel = all.filter((e) => e.level === entry.level).sort((a, b) => b.score - a.score);
    const others = all.filter((e) => e.level !== entry.level);
    const kept = byLevel.slice(0, 50);
    this.write([...others, ...kept]);
    return { rank: kept.indexOf(entry) + 1 };
  }
}

export const scores: ScoreStore = new LocalScoreStore();
