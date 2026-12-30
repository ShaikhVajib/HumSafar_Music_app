import { shuffled } from "./format";
import { searchItunes } from "./sources";
import { isReligiousTrack, singerMatches } from "./relevance";
import { leadArtist } from "./youtube-search";
import type { Track } from "../types";

/**
 * Listening-pattern suggestions.
 *
 * The profile is deliberately simple and honest: the artists the user plays
 * most (recent plays weigh heaviest, likes count too). Suggestions are real
 * songs by those artists, fetched live with the normal iTunes search, mixed
 * together and never repeating a song the user just played.
 */

/** The artists this listener plays and likes most, best first */
function topArtists(recent: Track[], liked: Track[], max = 4): string[] {
  const score = new Map<string, number>();
  const bump = (t: Track, w: number) => {
    if (w <= 0 || t.source === "radio" || t.source === "quran") return;
    const a = leadArtist(t.artist || "").trim();
    if (a) score.set(a, (score.get(a) ?? 0) + w);
  };
  recent.forEach((t, i) => bump(t, i < 8 ? 3 : i < 20 ? 1 : 0));
  liked.slice(0, 20).forEach((t) => bump(t, 2));
  return [...score.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([a]) => a);
}

/** Round-robin interleave: artists take turns so the list is a mix, not blocks */
function interleave(lists: Track[][], max: number): Track[] {
  const out: Track[] = [];
  const used = new Set<string>();
  let added = true;
  while (out.length < max && added) {
    added = false;
    for (const list of lists) {
      const next = list.find((t) => !used.has(t.id));
      if (next) {
        used.add(next.id);
        out.push(next);
        added = true;
        if (out.length >= max) break;
      }
    }
  }
  return out;
}

/**
 * The Home "Up next for you" mix: fresh songs by the listener's top artists,
 * excluding everything already in their recent plays and likes.
 */
export async function buildUpNextMix(recent: Track[], liked: Track[]): Promise<Track[]> {
  const artists = topArtists(recent, liked, 4);
  if (!artists.length) return [];
  const have = new Set([...recent, ...liked].map((t) => t.id));
  // A secular listener's mix never carries bhajans/bayans (and vice versa)
  const allowReligious = artists.some((a) => /\b(bhajan|chalisa|naat|quran|bayan|qawwali|aarti)\b/i.test(a));
  const results = await Promise.allSettled(artists.map((a) => searchItunes(a, undefined, 25)));
  const lists: Track[][] = [];
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    const fresh = r.value.filter(
      (t) => !have.has(t.id) && (allowReligious || !isReligiousTrack(t)),
    );
    if (fresh.length) lists.push(shuffled(fresh).slice(0, 6));
  }
  return interleave(lists, 12);
}

/** The artists inside the list being played, most frequent first */
function queueArtists(queueTracks: Track[], max = 4): string[] {
  const score = new Map<string, number>();
  for (const t of queueTracks) {
    if (t.source === "radio" || t.source === "quran") continue;
    const a = leadArtist(t.artist || "").trim();
    if (a) score.set(a, (score.get(a) ?? 0) + 1);
  }
  return [...score.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([a]) => a);
}

/** Religious tracks may only follow religious tracks (and the reverse) */
function contextAllowsReligious(current: Track, queueTracks: Track[]): boolean {
  if (isReligiousTrack(current)) return true;
  const checkable = queueTracks.filter((t) => t.source !== "radio" && t.source !== "quran");
  if (!checkable.length) return false;
  return checkable.filter((t) => isReligiousTrack(t)).length > checkable.length / 2;
}

/**
 * What to play next when the queue runs out: more songs from the SAME list
 * the listener picked — its current artist and the other artists in that
 * list — never an unrelated favourite from the wider collection. A
 * finished Bollywood list therefore never rolls into English songs (or
 * bhajans), and vice versa. Long-term favourites are only a fallback when
 * the queue itself named no artist at all.
 */
export async function suggestAfter(
  current: Track,
  recent: Track[],
  liked: Track[],
  queueIds: Set<string>,
  queueTracks: Track[] = [],
): Promise<Track[]> {
  if (current.source === "radio" || current.source === "quran") return [];
  const have = new Set<string>([...queueIds, current.id, ...recent.map((t) => t.id)]);
  const terms: string[] = [];
  const seenTerm = new Set<string>();
  const addTerm = (a: string) => {
    const k = a.trim().toLowerCase();
    if (k && !seenTerm.has(k)) {
      seenTerm.add(k);
      terms.push(a.trim());
    }
  };
  addTerm(leadArtist(current.artist || ""));
  queueArtists(queueTracks, 3).forEach(addTerm);
  if (!terms.length) topArtists(recent, liked, 2).forEach(addTerm);
  if (!terms.length) return [];
  const allowReligious = contextAllowsReligious(current, queueTracks);
  const results = await Promise.allSettled(terms.slice(0, 3).map((t) => searchItunes(t, undefined, 20)));
  const lists: Track[][] = [];
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    const fresh = r.value.filter(
      (t) =>
        !have.has(t.id) &&
        (allowReligious || !isReligiousTrack(t)) &&
        terms.some((term) => singerMatches(t, term)),
    );
    if (fresh.length) lists.push(shuffled(fresh).slice(0, 4));
  }
  return interleave(lists, 6);
}

/**
 * Builds a fresh list from the current song's own list context — used by
 * "Generate" after the queue was cleared, so a new Up Next grows from the
 * same artists/kind the listener was just hearing, nothing else.
 */
export async function generateFromContext(
  current: Track,
  queueTracks: Track[],
  excludeIds: Set<string>,
  count = 18,
): Promise<Track[]> {
  if (current.source === "radio" || current.source === "quran") return [];
  const terms: string[] = [];
  const seenTerm = new Set<string>();
  const addTerm = (a: string) => {
    const k = a.trim().toLowerCase();
    if (k && !seenTerm.has(k)) {
      seenTerm.add(k);
      terms.push(a.trim());
    }
  };
  addTerm(leadArtist(current.artist || ""));
  queueArtists(queueTracks, 4).forEach(addTerm);
  if (!terms.length) return [];
  const allowReligious = contextAllowsReligious(current, queueTracks);
  const results = await Promise.allSettled(terms.slice(0, 4).map((t) => searchItunes(t, undefined, 25)));
  const pool: Track[] = [];
  const seen = new Set(excludeIds);
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const t of r.value) {
      if (seen.has(t.id)) continue;
      if (!allowReligious && isReligiousTrack(t)) continue;
      if (!terms.some((term) => singerMatches(t, term))) continue;
      seen.add(t.id);
      pool.push(t);
    }
  }
  return shuffled(pool).slice(0, count);
}
