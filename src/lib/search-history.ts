import { read, write } from "./storage";

/** The visitor's own search terms, newest first, remembered on this device */
const KEY = "dono.recent-searches";
const MAX = 8;

/** Terms to reflect at the top of Quick picks */
export function recentSearches(): string[] {
  const list = read<unknown>(KEY, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter((t): t is string => typeof t === "string" && t.trim().length >= 2)
    .slice(0, MAX);
}

/** Puts a freshly searched term at the front of the remembered list (and returns the list) */
export function rememberSearch(term: string): string[] {
  const q = term.trim().replace(/\s+/g, " ");
  // Pasted YouTube links are played, not searched, so they never become picks
  if (q.length < 2 || /youtu\.?be/i.test(q)) return recentSearches();
  const next = [q, ...recentSearches().filter((t) => t.toLowerCase() !== q.toLowerCase())].slice(0, MAX);
  write(KEY, next);
  return next;
}

/** Forgets every remembered term, leaving only the usual suggestions */
export function clearSearches(): string[] {
  write(KEY, []);
  return [];
}
