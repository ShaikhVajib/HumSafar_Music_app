import type { Category } from "../data/categories";
import { EVERY_TRACK } from "../data/tapes";
import type { Track } from "../types";
import { searchItunes } from "./sources";
import { searchYouTube } from "./youtube-search";

/** How many songs arrive with each batch */
export const BATCH = 20;

/** Extra words that make the same search turn up different songs */
const MODIFIERS = [
  "",
  " songs",
  " playlist",
  " full song",
  " best songs",
  " new songs",
  " live",
  " jukebox",
  " mashup",
  " remix",
  " old",
  " unplugged",
  " popular",
  " top hits",
  " non stop",
  " audio",
];

/** Singers get a shorter set of words: too many odd words give odd results */
const SINGER_MODIFIERS = ["", " songs", " playlist", " full song", " best songs", " live", " popular", " new songs"];

/** The app's own tapes, so a category is never empty while the network catches up */
export function seedTracks(category: Category): Track[] {
  return EVERY_TRACK.filter((t) => category.seed.test(`${t.title} ${t.artist} ${t.film ?? ""}`));
}

function queryFor(source: { queries: string[] }, singer: string | null, index: number): string {
  const base = source.queries[index % source.queries.length];
  const list = singer ? SINGER_MODIFIERS : MODIFIERS;
  const modifier = list[Math.floor(index / source.queries.length) % list.length];
  return `${singer ? `${singer} ` : ""}${base}${modifier}`;
}

async function look(query: string, signal?: AbortSignal): Promise<Track[]> {
  const found = await searchYouTube(query, signal);
  return found.filter((t) => t.source === "youtube");
}

/**
 * Fetches the next batch of songs for a category. Batches never end: each one
 * asks a slightly different question, so there is always something new.
 */
export async function loadBatch(
  source: { queries: string[] },
  singer: string | null,
  batch: number,
  seen: Set<string>,
  signal?: AbortSignal,
): Promise<Track[]> {
  const start = batch * 2;
  const questions = [queryFor(source, singer, start), queryFor(source, singer, start + 1)];
  const results = await Promise.allSettled(questions.map((q) => look(q, signal)));

  const out: Track[] = [];
  const take = (tracks: Track[]) => {
    for (const t of tracks) {
      if (out.length >= BATCH) return;
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      out.push(t);
    }
  };
  for (const r of results) if (r.status === "fulfilled") take(r.value);

  // Not enough came back: ask a couple of other questions before giving up
  if (out.length < BATCH) {
    for (let extra = 0; extra < 4 && out.length < BATCH; extra++) {
      const more = await look(queryFor(source, singer, start + 2 + extra), signal).catch(() => [] as Track[]);
      take(more);
    }
  }

  // Still short: iTunes keeps the list full even when the video search is down
  if (out.length < BATCH) {
    const spare = await searchItunes(questions[0], signal, 25).catch(() => [] as Track[]);
    take(spare);
  }
  return out;
}
