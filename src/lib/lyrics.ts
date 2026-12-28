import type { Track } from "../types";
import { plain } from "./format";
import { getJson } from "./net";
import { baseTitle, leadArtist } from "./youtube-search";

export interface LyricLine {
  /** Seconds from the start, or null when the lyrics aren't timed */
  at: number | null;
  text: string;
}

export interface Lyrics {
  lines: LyricLine[];
  timed: boolean;
  /** Length of the recording these were written for */
  duration: number;
}

interface LrcEntry {
  trackName: string;
  artistName: string;
  albumName: string | null;
  duration: number;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

/** Hindi songs often have lyrics in both scripts */
export interface LyricsSet {
  latin: Lyrics | null;
  native: Lyrics | null;
}

const INDIC = /[\u0600-\u06ff\u0900-\u0dff]/;

const cache = new Map<string, Promise<LyricsSet | null>>();

function parse(entry: LrcEntry): Lyrics {
  if (entry.syncedLyrics) {
    const lines: LyricLine[] = [];
    for (const row of entry.syncedLyrics.split("\n")) {
      const stamps = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
      const text = row.replace(/\[[^\]]*\]/g, "").trim();
      for (const s of stamps) lines.push({ at: Number(s[1]) * 60 + Number(s[2]), text });
    }
    lines.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
    if (lines.length) return { lines, timed: true, duration: entry.duration };
  }
  return {
    lines: (entry.plainLyrics ?? "").split("\n").map((text) => ({ at: null, text: text.trim() })),
    timed: false,
    duration: entry.duration,
  };
}

async function find(track: Track): Promise<LyricsSet | null> {
  const title = baseTitle(track.title);
  const artist = leadArtist(track.artist);
  const entries = await getJson<LrcEntry[]>(
    `https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`,
    undefined,
    12000,
  );
  const wanted = plain(title);
  const usable = entries.filter(
    (e) => !e.instrumental && (e.syncedLyrics || e.plainLyrics) && plain(e.trackName).includes(wanted),
  );
  if (!usable.length) return null;
  const score = (e: LrcEntry) =>
    (e.syncedLyrics ? 0 : 30) +
    (track.duration ? Math.min(60, Math.abs(e.duration - track.duration)) : 0) +
    (track.film && e.albumName && plain(e.albumName).includes(plain(track.film)) ? -10 : 0);
  usable.sort((a, b) => score(a) - score(b));
  const isIndic = (e: LrcEntry) => INDIC.test(e.syncedLyrics ?? e.plainLyrics ?? "");
  const native = usable.find(isIndic);
  const latin = usable.find((e) => !isIndic(e));
  return { native: native ? parse(native) : null, latin: latin ? parse(latin) : null };
}

export function getLyrics(track: Track): Promise<LyricsSet | null> {
  const hit = cache.get(track.id);
  if (hit) return hit;
  const job = find(track);
  cache.set(track.id, job);
  job.catch(() => cache.delete(track.id));
  return job;
}
