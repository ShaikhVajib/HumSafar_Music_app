import type { Track } from "../types";
import { cleanTitle, plain } from "./format";
import { getJson, hedge, HttpError } from "./net";
import { officialScore } from "./relevance";
import { read, write } from "./storage";

/**
 * YouTube only allows direct search with an API key. Without one, search goes through
 * public Piped and Invidious servers. They are run by volunteers and come and go,
 * so the app remembers which one answered last and falls back to the rest.
 * Playback never touches them: songs always play in YouTube's own player.
 */
export const SERVERS = [
  "piped:https://api.piped.private.coffee",
  "invidious:https://invidious.materialio.us",
  "piped:https://pipedapi.ducks.party",
  "invidious:https://yt.chocolatemoo53.com",
];

export const LAST_GOOD = "dono.search-server";
const KEY = "dono.youtube-key";

export const getYouTubeKey = () => read<string>(KEY, "");
export const setYouTubeKey = (key: string) => write(KEY, key.trim());

const cache = new Map<string, Track[]>();

/** Drops the in-memory YouTube search cache (Settings → Clear cache) */
export function clearSearchCache() {
  cache.clear();
}

export function toTrack(id: string, rawTitle: string, channel: string, duration: number): Track {
  const { title, artist } = cleanTitle(rawTitle, channel);
  return {
    id: `youtube:${id}`,
    source: "youtube",
    sourceId: id,
    title,
    fullTitle: rawTitle,
    artist,
    channel,
    duration: duration > 0 ? duration : undefined,
    art: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
    link: `https://www.youtube.com/watch?v=${id}`,
  };
}

interface PipedItem {
  type: string;
  url: string;
  title: string;
  uploaderName: string | null;
  duration: number;
  isShort?: boolean;
}

interface InvidiousItem {
  type: string;
  videoId: string;
  title: string;
  author: string;
  lengthSeconds: number;
}

class NoResults extends Error {}

async function ask(server: string, query: string, signal?: AbortSignal): Promise<Track[]> {
  const split = server.indexOf(":");
  const kind = server.slice(0, split);
  const base = server.slice(split + 1);
  const q = encodeURIComponent(query);
  let tracks: Track[];
  if (kind === "piped") {
    const data = await getJson<{ items?: PipedItem[] }>(`${base}/search?q=${q}&filter=videos`, signal, 8000);
    tracks = (data.items ?? [])
      .filter((i) => i.type === "stream" && i.duration > 0 && !i.isShort)
      .map((i) => toTrack(i.url.split("v=")[1]?.slice(0, 11) ?? "", i.title, i.uploaderName ?? "YouTube", i.duration));
  } else {
    const data = await getJson<InvidiousItem[]>(`${base}/api/v1/search?q=${q}&type=video`, signal, 8000);
    tracks = data
      .filter((i) => i.type === "video" && i.lengthSeconds > 0)
      .map((i) => toTrack(i.videoId, i.title, i.author, i.lengthSeconds));
  }
  tracks = tracks.filter((t) => t.sourceId.length === 11);
  // A blocked server also answers with an empty list, so let the others have a go
  if (!tracks.length) throw new NoResults();
  return tracks;
}

function isoSeconds(iso: string): number {
  const m = iso.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return +(m[1] ?? 0) * 86400 + +(m[2] ?? 0) * 3600 + +(m[3] ?? 0) * 60 + +(m[4] ?? 0);
}

interface VideoList {
  items: { id: string; snippet: { title: string; channelTitle: string }; contentDetails: { duration: string } }[];
}

const DATA_API = "https://www.googleapis.com/youtube/v3";

async function describe(ids: string[], key: string, signal?: AbortSignal): Promise<Track[]> {
  if (!ids.length) return [];
  const data = await getJson<VideoList>(
    `${DATA_API}/videos?part=snippet,contentDetails&id=${ids.join(",")}&key=${key}`,
    signal,
  );
  return data.items.map((v) =>
    toTrack(v.id, v.snippet.title, v.snippet.channelTitle, isoSeconds(v.contentDetails.duration)),
  );
}

async function askYouTube(query: string, key: string, signal?: AbortSignal): Promise<Track[]> {
  const found = await getJson<{ items: { id: { videoId: string } }[] }>(
    `${DATA_API}/search?part=id&type=video&videoEmbeddable=true&maxResults=20&q=${encodeURIComponent(query)}&key=${key}`,
    signal,
  );
  return describe(
    found.items.map((i) => i.id.videoId),
    key,
    signal,
  );
}

/** Checks a key with the cheapest call there is, so a typo is caught straight away */
export async function testYouTubeKey(key: string): Promise<"ok" | "bad" | "offline"> {
  try {
    await getJson(`${DATA_API}/videos?part=id&id=JGwWNGJdvx8&key=${encodeURIComponent(key.trim())}`);
    return "ok";
  } catch (err) {
    return err instanceof HttpError ? "bad" : "offline";
  }
}

/** Last resort: Invidious publishes which of its servers accept outside requests */
async function discover(query: string, signal?: AbortSignal): Promise<Track[]> {
  const list = await getJson<[string, { api: boolean | null; cors: boolean | null; uri: string }][]>(
    "https://api.invidious.io/instances.json?sort_by=health",
    signal,
  );
  const open = list
    .filter(([, i]) => i.api && i.cors && i.uri.startsWith("https"))
    .map(([, i]) => `invidious:${i.uri}`)
    .filter((s) => !SERVERS.includes(s));
  if (!open.length) throw new Error("no server");
  return Promise.any(open.map((s) => ask(s, query, signal)));
}

export async function searchYouTube(
  query: string,
  signal?: AbortSignal,
  fresh = false,
): Promise<Track[]> {
  const q = query.trim();
  // fresh: display lists always fetch new data instead of the cached answer
  const known = fresh ? undefined : cache.get(q.toLowerCase());
  if (known) return known;

  const key = getYouTubeKey();
  let tracks: Track[] | null = null;
  if (key) {
    try {
      tracks = await askYouTube(q, key, signal);
    } catch (err) {
      if (signal?.aborted) throw err; // otherwise the daily quota ran out: use the open servers
    }
  }
  if (!tracks) {
    const usual = read<string>(LAST_GOOD, SERVERS[0]);
    const others = SERVERS.filter((s) => s !== usual);
    let answered = false;
    const attempt = async (server: string) => {
      try {
        return await ask(server, q, signal);
      } catch (err) {
        if (err instanceof NoResults) answered = true;
        throw err;
      }
    };
    tracks = await hedge(
      () => attempt(usual),
      () =>
        Promise.any(
          others.map(async (server) => {
            const found = await attempt(server);
            write(LAST_GOOD, server);
            return found;
          }),
        ).catch(() => discover(q, signal)),
      3500,
    ).catch((err: unknown) => {
      if (answered && !signal?.aborted) return [];
      throw err;
    });
  }
  cache.set(q.toLowerCase(), tracks);
  return tracks;
}

const WRONG_VERSION =
  /\b(lofi|lo fi|cover|remix|slowed|reverb|karaoke|reaction|mashup|8d|instrumental|sped up|1 hour|loop|teaser|trailer|making|tutorial|piano|guitar|unplugged|jukebox|ringtone|nightcore|status|live)\b/;

/** "Tu Mil Jaaye (From "KING")" → "Tu Mil Jaaye" */
export const baseTitle = (title: string) => title.replace(/\s*[([].*$/, "").replace(/\s+-\s+.*$/, "").trim() || title;

export const leadArtist = (artist: string) => artist.split(/,|&|\bfeat\b|\bft\b|\bx\b/i)[0].trim();

function fit(candidate: Track, wanted: Track, rank: number): number {
  const text = plain(`${candidate.fullTitle ?? candidate.title} ${candidate.artist}`);
  const words = plain(baseTitle(wanted.title)).split(" ");
  const hits = words.filter((w) => text.includes(w)).length / words.length;
  let score = hits * 50 - rank;
  if (hits < 0.6) score -= 60;
  const artist = plain(leadArtist(wanted.artist));
  if (artist && text.includes(artist)) score += 20;
  // The real owner's upload (Topic/VEVO/label/the singer's own channel)
  // beats a random channel's copy of the same-named song.
  score += Math.max(-20, Math.min(30, officialScore(candidate) * 0.4));
  if (wanted.film && text.includes(plain(wanted.film))) score += 12;
  if (WRONG_VERSION.test(text) && !WRONG_VERSION.test(plain(wanted.title))) score -= 40;
  if (wanted.duration && candidate.duration) {
    const gap = Math.abs(wanted.duration - candidate.duration);
    score += gap <= 8 ? 12 : gap <= 45 ? 4 : gap > 150 ? -15 : 0;
  }
  if (candidate.duration && (candidate.duration < 90 || candidate.duration > 720)) score -= 30;
  return score;
}

/** Finds a playable upload for a song we only know by name */
export async function findOnYouTube(
  wanted: Track,
  exclude: ReadonlySet<string>,
  signal?: AbortSignal,
): Promise<Track | null> {
  const query = [baseTitle(wanted.title), leadArtist(wanted.artist), wanted.film ?? ""].join(" ").trim();
  const results = await searchYouTube(query, signal);
  const ranked = results
    .map((track, i) => ({ track, score: exclude.has(track.sourceId) ? -1 : fit(track, wanted, i) }))
    .filter((r) => r.score >= 45)
    .sort((a, b) => b.score - a.score);
  return ranked[0]?.track ?? null;
}

export function parseYouTubeLink(text: string): { video: string | null; list: string | null } | null {
  const t = text.trim();
  if (!/youtu\.?be/i.test(t) || /\s/.test(t)) return null;
  let url: URL;
  try {
    url = new URL(/^https?:/i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  let id: string | null | undefined = null;
  if (host === "youtu.be") id = url.pathname.slice(1, 12);
  else if (host === "youtube.com" || host === "youtube-nocookie.com")
    id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/)?.[1];
  else return null;
  const video = id && /^[\w-]{11}$/.test(id) ? id : null;
  const list = url.searchParams.get("list");
  return video || list ? { video, list } : null;
}

/** Title and channel for a pasted link. Fails if the owner has turned embedding off. */
export async function lookupVideo(id: string, signal?: AbortSignal): Promise<Track> {
  const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
  const data = await getJson<{ title: string; author_name: string }>(
    `https://www.youtube.com/oembed?format=json&url=${watch}`,
    signal,
  );
  return toTrack(id, data.title, data.author_name, 0);
}

/** Names for a list of video ids. Uses the API key if there is one, otherwise asks one at a time. */
export async function lookupMany(ids: string[], signal?: AbortSignal): Promise<Track[]> {
  const key = getYouTubeKey();
  if (key) {
    try {
      const pages: Track[] = [];
      for (let i = 0; i < ids.length; i += 50) pages.push(...(await describe(ids.slice(i, i + 50), key, signal)));
      return pages;
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }
  const out: (Track | null)[] = new Array(ids.length).fill(null);
  let next = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < ids.length && !signal?.aborted) {
        const i = next++;
        out[i] = await lookupVideo(ids[i], signal).catch(() => null);
      }
    }),
  );
  return out.filter((t): t is Track => t !== null);
}
