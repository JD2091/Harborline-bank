/* Nickname hygiene. Nicknames appear on a screen-shared leaderboard in a
   corporate webinar, so the presenter filters them again even though the
   vote app already checks at join time (the public app is not trusted).
   Extend BLOCK with Marketing/Legal's list before the event. */

const MAX = 20;

/** Strip markup characters and control characters, collapse spaces, cap the length. */
export function cleanNick(s: unknown): string {
  return String(s ?? "")
    .replace(/[<>&"'`\\]/g, "")
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX);
}

// Blocked anywhere, after folding leetspeak and removing everything except a–z
// ("F.u.c.k", "fuuck" excluded). Only words that never appear inside innocent names.
const BLOCK = ["fuck", "shit", "bitch", "asshole", "whore", "slut", "nigger", "nigga", "faggot", "porn", "dildo", "jizz", "wank"];
// Blocked only as a whole word, because they hide inside innocent words
// (document, analyst, grape, peacock, Dickens, Scunthorpe, ...).
const WHOLE_WORD = new Set([
  "ass", "fag", "tit", "tits", "sex", "kkk", "cum", "anal", "rape", "cock", "dick", "prick", "cunt", "twat",
  "pussy", "penis", "vagina", "boob", "boobs", "bastard", "retard", "nazi", "hitler", "kys"
]);

const LEET: Record<string, string> = { "0": "o", "1": "i", "!": "i", "3": "e", "4": "a", "@": "a", "5": "s", "$": "s", "7": "t", "8": "b", "9": "g", "+": "t" };

function fold(s: string): string {
  return s.toLowerCase().replace(/[0-9!@$+]/g, (c) => LEET[c] ?? c);
}

export function isBlockedNick(s: string): boolean {
  const f = fold(s);
  const squashed = f.replace(/[^a-z]/g, "");
  if (BLOCK.some((w) => squashed.includes(w))) return true;
  return f.split(/[^a-z]+/).some((w) => WHOLE_WORD.has(w));
}

export function nickError(s: string): string | null {
  const n = cleanNick(s);
  if (n.length < 2) return "Pick a nickname with at least 2 characters";
  if (isBlockedNick(n)) return "Please pick a different nickname";
  return null;
}

/* Random nickname suggestions: the vote app's 🎲 button and the demo's simulated audience. */
const ADJ = ["Turbo", "Agentic", "Bullish", "Prime", "Express", "Fearless", "Midnight", "Golden", "Rapid", "Chill", "Sharp", "Compound", "Liquid", "Steady"];
const NOUN = ["Teller", "Ledger", "Underwriter", "Auditor", "Vault", "Wire", "Escrow", "Mortgage", "Rate Lock", "Bot", "Architect", "Analyst", "Blue Chip", "Dividend"];
const pick = <T,>(a: readonly T[], rand: () => number) => a[Math.min(a.length - 1, Math.floor(rand() * a.length))];
export function randomNick(rand: () => number = Math.random): string {
  return `${pick(ADJ, rand)} ${pick(NOUN, rand)}`;
}

/** What the presenter shows: the nickname, or "Guest 1a2b" if it is empty or blocked. */
export function displayNick(nick: string, deviceId: string): string {
  const n = cleanNick(nick);
  return n.length >= 2 && !isBlockedNick(n) ? n : "Guest " + deviceId.slice(-4);
}
