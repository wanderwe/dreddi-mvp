// What someone typed before signing in survives the trip, also by a magic link that opens in a new tab
// (where sessionStorage starts empty): it is kept in localStorage for a day and taken back once.

const PREFIX = "dreddi-sign-in-stash:";
const KEEP_MS = 24 * 60 * 60 * 1000;

export function stashForSignIn(key: string, value: string | null) {
  if (!value) return;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), value }));
  } catch {
    // No storage: the text is just lost.
  }
}

export function takeSignInStash(key: string, now = Date.now()): string | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    localStorage.removeItem(PREFIX + key);
    const saved = JSON.parse(raw) as { at?: number; value?: unknown };
    if (typeof saved.value !== "string" || typeof saved.at !== "number" || now - saved.at > KEEP_MS) return null;
    return saved.value;
  } catch {
    return null;
  }
}
