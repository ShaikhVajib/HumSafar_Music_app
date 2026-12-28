import type { Category } from "../data/categories";
import { EVERY_TRACK } from "../data/tapes";
import { shuffled } from "./format";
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

/** Freshness words, sometimes appended so the same question finds newer uploads */
const FRESH_WORDS = ["", "", "", " latest", " new", " 2026", " 2025", " trending"];

/**
 * The app's own tapes, shuffled on every call so a category never opens
 * with the same static order twice. These are fillers only: the live
 * fetch leads the list (see CategoryView).
 */
export function seedTracks(category: Category): Track[] {
  return shuffled(
    EVERY_TRACK.filter((t) => category.seed.test(`${t.title} ${t.artist} ${t.film ?? ""}`)),
  );
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * A random search question for a category: a random base phrase, a random
 * modifier and sometimes a freshness word, so every visit asks YouTube
 * something slightly different and gets different songs back. `asked`
 * keeps one batch from asking the same question twice.
 */
function randomQuery(
  source: { queries: string[] },
  singer: string | null,
  asked: Set<string>,
): string | null {
  if (!source.queries.length) return null;
  const list = singer ? SINGER_MODIFIERS : MODIFIERS;
  for (let attempt = 0; attempt < 10; attempt++) {
    const q = `${singer ? `${singer} ` : ""}${pick(source.queries)}${pick(list)}${pick(FRESH_WORDS)}`;
    if (!asked.has(q)) {
      asked.add(q);
      return q;
    }
  }
  return null;
}

async function look(query: string, signal?: AbortSignal): Promise<Track[]> {
  // fresh: never the cached answer — every visit fetches new data
  const found = await searchYouTube(query, signal, true);
  return found.filter((t) => t.source === "youtube");
}

/**
 * Fetches the next batch of songs for a category. The questions are picked
 * at random and never answered from cache, so batches keep bringing new
 * songs, and reopening a category shows a different list every time.
 */
export async function loadBatch(
  source: { queries: string[] },
  singer: string | null,
  _batch: number,
  seen: Set<string>,
  signal?: AbortSignal,
): Promise<Track[]> {
  if (!source.queries.length) return [];
  const asked = new Set<string>();
  const out: Track[] = [];
  let firstQuery = "";

  const take = (tracks: Track[]) => {
    for (const t of tracks) {
      if (out.length >= BATCH) return;
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      out.push(t);
    }
  };

  const askOnce = async () => {
    const q = randomQuery(source, singer, asked);
    if (!q) return;
    if (!firstQuery) firstQuery = q;
    take(await look(q, signal).catch(() => [] as Track[]));
  };

  await Promise.allSettled([askOnce(), askOnce()]);
  for (let extra = 0; extra < 8 && out.length < BATCH; extra++) await askOnce();

  // Still short: iTunes keeps the list full even when the video search is down
  if (out.length < BATCH && firstQuery) {
    const spare = await searchItunes(firstQuery, signal, 25).catch(() => [] as Track[]);
    take(spare);
  }
  return shuffled(out);
}
