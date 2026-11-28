/**
 * Says numbers out loud using the device's built-in voice, so a pre-reader hears "Five! Two and three!".
 * Silently does nothing where speech synthesis is unavailable (e.g. some Android TV web views).
 */

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

export function numberWord(n: number): string {
  return WORDS[n] ?? String(n);
}

let enabled = true;

export function setSpeechEnabled(on: boolean): void {
  enabled = on;
}

export function say(text: string, interrupt = true): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    if (interrupt) window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.95;
    u.pitch = 1.25;
    u.volume = 1;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}
