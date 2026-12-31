import { plain } from "./format";
import type { Track } from "../types";

/**
 * What belongs in a list, and which upload deserves to play first.
 *
 * Category and playlist lists used to drift: a Bollywood batch could carry
 * English pop, a singer filter could show other singers, a long-drive list
 * could surface a bhajan, and playback could pick a random channel's upload
 * of a song over the official one. These small pure checks fix that at the
 * source so every list builder (categories, tapes, suggestions, playback
 * matching) judges tracks the same way.
 */

/** Everything searchable about a track, flattened for matching */
export function trackText(t: Track): string {
  return plain(`${t.fullTitle ?? t.title} ${t.title} ${t.artist} ${t.film ?? ""} ${t.channel ?? ""}`);
}

// ---- Religious content ----------------------------------------------------
// Religion songs belong only in religion categories (Bhajan & Devotional,
// Islamic, Quran). Secular lists (Long Drive, Bollywood, Party, Lofi...)
// must never surface them.

const RELIGIOUS_STRONG =
  /\b(chalisa|bhajan|aarti|kirtan|devotional|stotra|vandana|hanuman|jagran|katha|gospel|quran|koran|quranic|surah|naat|hamd|bayan|qawwali|nasheed|nashid|manqabat|tafsir|tilawat|qirat|zikr|islamic songs?|islamic lectures?)\b/;

const RELIGIOUS_PHRASES =
  /(shree hanuman|hare krishna|radha krishna|om namah|hari om|naat sharif|allah hoo|shree ram|jai shree|gita paath|hanuman chalisa|shiv chalisa|krishna chalisa|tajdar[\s-]*e[\s-]*haram|madina|madinah|rasool|ya nabi)/;

/** True when the track is devotional / religious content of any faith */
export function isReligiousTrack(t: Track): boolean {
  const text = trackText(t);
  return RELIGIOUS_STRONG.test(text) || RELIGIOUS_PHRASES.test(text);
}

// ---- Official uploads ------------------------------------------------------
// The same song can be uploaded by the artist's "- Topic" channel, an
// official label (T-Series, Sony Music...), the verified artist channel —
// or by anyone at all. Official uploads should play and show first.

const LABEL_WORDS =
  /(t series|sony music|zee music|yash raj|yrf|saregama|tips industries|venus|hungama|red chillies|excel entertainment|salman khan films|universal music|warner music|music label|worldwide records|speed records|white hill music|desi tadka)/;

/** How "official" an upload looks, from its channel. Higher is better. */
export function officialScore(t: Track): number {
  if (t.source === "itunes") return 30; // clean catalogue metadata, real artist
  if (t.source === "audius" || t.source === "jamendo" || t.source === "local") return 15;
  if (t.source === "radio") return 0;
  if (t.source !== "youtube") return 20;

  const rawChannel = (t.channel ?? "").trim();
  // Curated catalogue uploads carry no channel information: neutral-positive
  if (!rawChannel) return 30;
  const channel = plain(rawChannel);
  let score = 0;
  if (/topic$/i.test(rawChannel)) score += 45;
  if (/vevo$/i.test(rawChannel)) score += 30;
  const label = LABEL_WORDS.test(channel);
  if (label) score += 30;

  const artist = plain(t.artist);
  if (artist && channel) {
    if (channel === artist || channel.includes(artist)) score += 30;
    else {
      const first = artist.split(" ")[0];
      if (first.length > 2 && new RegExp(`(^| )${escapeRegExp(first)}( |$)`).test(channel)) score += 15;
    }
  }
  if (/\bofficial\b/.test(plain(t.fullTitle ?? t.title))) score += 8;
  if (!label && !/topic$/i.test(rawChannel) && /(cover|karaoke|ringtone|status|download|lofi|dj remix)/.test(channel)) {
    score -= 40;
  }
  return Math.max(-50, Math.min(100, score));
}

/** Good enough to count as an official upload for display and filtering */
export function isOfficialUpload(t: Track): boolean {
  if (t.source !== "youtube") return true;
  if (!(t.channel ?? "").trim()) return true; // curated catalogue upload
  return officialScore(t) >= 35;
}

/**
 * Official uploads first, everything else after — shuffled inside each
 * tier, so lists stay fresh while official versions lead.
 */
export function officialTierShuffle(tracks: Track[]): Track[] {
  const first: Track[] = [];
  const rest: Track[] = [];
  for (const t of tracks) (isOfficialUpload(t) ? first : rest).push(t);
  return [...shuffledCopy(first), ...shuffledCopy(rest)];
}

function shuffledCopy<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ---- Singer and category matching -----------------------------------------

/**
 * True when the track really belongs to the named singer. The artist field
 * and upload channel decide first; a YouTube title only counts when the
 * singer is credited in their own title segment ("Song | Film | Arijit
 * Singh | 4K") — a compilation merely mentioning the name ("Best of
 * Arijit Singh Songs") does not pass.
 */
export function singerMatches(t: Track, singer: string): boolean {
  const name = plain(singer);
  if (!name) return true;
  const wordIn = (text: string, word: string) =>
    !!word && new RegExp(`(^| )${escapeRegExp(word)}( |$)`).test(` ${text} `);
  const artist = plain(t.artist);
  const channel = plain(t.channel ?? "");
  const first = name.split(" ")[0];
  if (artist.includes(name) || channel.includes(name)) return true;
  if (wordIn(artist, first) || wordIn(channel, first)) return true;
  const full = t.fullTitle ?? "";
  if (full) {
    for (const seg of full.split(/[|–—-]/).map((s) => plain(s)).filter(Boolean)) {
      if (seg === name) return true;
      if (seg.includes(name) && seg.length <= name.length + 14) return true;
    }
  }
  return false;
}

// Covers, karaoke, slowed edits and the like are not "the song" in a
// category list. (Party & DJ keeps them deliberately.)
const VERSION_NOISE =
  /\b(lofi|lo fi|cover|karaoke|reaction|slowed|reverb|sped up|8d|ringtone|nightcore|whatsapp status|tutorial|teaser|trailer|remix|mashup|unplugged|jukebox|dj)\b/;

// Very famous Western pop acts: their presence in a Bollywood list always
// means the search drifted (the English category is where they belong).
const WESTERN_STARS =
  /\b(taylor swift|ed sheeran|billie eilish|adele|coldplay|bruno mars|the weeknd|eminem|rihanna|beyonce|justin bieber|one direction|maroon 5|selena gomez|ariana grande|dua lipa|harry styles|imagine dragons|camila cabello|shawn mendes|post malone|kanye west|katy perry|lady gaga|michael jackson)\b/;

// Any non-Latin script in the title/artist: never an English Hits track.
const NON_LATIN = /[\u0900-\u097F\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0BFF\u0600-\u06FF\u0750-\u077F\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/;

export interface RelevanceOptions {
  singer?: string | null;
  /** Religion categories (Islamic, Bhajan & Devotional) allow religious tracks */
  allowReligious?: boolean;
  /** Party & DJ keeps remixes and DJ versions */
  allowVersions?: boolean;
  categoryId?: string;
}

/**
 * The one gate every category/playlist list passes through: religious
 * content only where it belongs, no cover/version noise, no marathon-long
 * mixes in normal song lists, the requested singer only, and no drift
 * into the wrong language family.
 */
export function passesRelevance(t: Track, opts: RelevanceOptions = {}): boolean {
  const text = trackText(t);

  if (!opts.allowReligious && isReligiousTrack(t)) return false;

  if (!opts.allowVersions && VERSION_NOISE.test(text)) return false;

  if (opts.singer && !singerMatches(t, opts.singer)) return false;

  // Marathon uploads (1-hour loops, full-album videos) are not songs in a
  // list. Lectures and devotional recordings legitimately run long.
  if (
    !opts.allowReligious &&
    opts.categoryId !== "party" &&
    t.source === "youtube" &&
    t.duration &&
    t.duration > 900
  ) {
    return false;
  }

  if (opts.categoryId === "english") {
    const raw = `${t.fullTitle ?? t.title} ${t.artist} ${t.channel ?? ""}`;
    if (NON_LATIN.test(raw)) return false;
  }

  if (opts.categoryId === "bollywood" && WESTERN_STARS.test(text)) return false;

  return true;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
