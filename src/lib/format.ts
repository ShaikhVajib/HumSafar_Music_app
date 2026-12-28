import type { Track } from "../types";

export function clock(seconds: number | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}

export function spokenTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return m ? `${m} min ${s % 60} sec` : `${s} sec`;
}

export function songCount(tracks: Track[], noun = "song"): string {
  const n = tracks.length;
  const total = tracks.reduce((sum, t) => sum + (t.duration ?? 0), 0);
  const label = `${n} ${noun}${n === 1 ? "" : "s"}`;
  if (total < 60) return label;
  const mins = Math.round(total / 60);
  if (mins < 60) return `${label}, ${mins} min`;
  const h = Math.floor(mins / 60);
  return `${label}, ${h} hr ${mins % 60} min`;
}

/** Lowercase, accent-free words, for comparing titles */
export function plain(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\p{M} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const NOISE =
  /\b(official|full|hd|4k|8k|uhd|video|audio|song|music|lyrical|lyrics?|lyric|visuali[sz]er|with|title|track|best|new|remaster(ed)?|explicit|m\/v|mv|\d{4})\b/gi;

/**
 * Upload titles are long: "Kesariya - Brahmāstra | Ranbir Kapoor | Arijit Singh | 4K".
 * This pulls out the song name for the player and queue.
 */
export function cleanTitle(raw: string, channel: string): { title: string; artist: string } {
  let title = raw.replace(/\s+/g, " ").trim();
  let artist = channel.replace(/\s*-\s*Topic$/i, "").replace(/VEVO$/i, "").trim();

  // Drop bracketed parts made only of filler, keep ones that say something (Slowed, Live, Cover)
  title = title.replace(/[([{][^)\]}]*[)\]}]/g, (part) => {
    const inner = part.slice(1, -1);
    return plain(inner.replace(NOISE, "")).length > 2 ? part : "";
  });
  title = (title.split(/\s*[|｜]{1,2}\s*/)[0] || title).trim();

  const dash = title.match(/^(.{2,60}?)\s+[-–—]\s+(.{2,})$/);
  if (dash) {
    const left = plain(dash[1]);
    const who = plain(artist).replace(/ /g, "");
    if (who && (left.replace(/ /g, "").includes(who) || who.includes(left.replace(/ /g, "")))) {
      artist = dash[1].trim();
      title = dash[2].trim();
    }
  }
  title = title
    .replace(/^(lyrical|full song|full video|official video|video|audio)\s*[:\-–]\s*/i, "")
    .replace(/\s*[-–:,]?\s*\b(full|official)\s+(video|audio|music|lyric|hd)?\s*(video|song|audio)?\s*$/i, "")
    .replace(/\s*\b(video|audio) song\s*$/i, "")
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .trim();

  return { title: title || raw, artist: artist || channel };
}

/** Square crops of the right size for artwork hosts that support it */
export function artAt(url: string | undefined, size: number): string | undefined {
  if (!url) return undefined;
  if (url.includes("mzstatic.com")) return url.replace(/\/\d+x\d+bb(-\d+)?\.(jpg|png|webp)$/, `/${size}x${size}bb.jpg`);
  return url;
}

export function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const SOURCE_NAME: Record<Track["source"], string> = {
  youtube: "YouTube",
  audius: "Audius",
  jamendo: "Jamendo",
  radio: "Live radio",
  itunes: "iTunes",
  local: "This device",
  quran: "Quran",
};
