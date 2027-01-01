import type { Track } from "../types";
import { read, write } from "./storage";
import { getJson, hedge } from "./net";
import { LAST_GOOD, SERVERS, getYouTubeKey, lookupMany, toTrack } from "./youtube-search";

/**
 * Ready-made YouTube playlists: search them by name, then copy one into the
 * listener's own playlists. Uses the same free servers as song search (and
 * the optional YouTube key when one is set). Songs in a saved playlist play
 * like any other YouTube song.
 */

export interface YouTubePlaylist {
  /** YouTube playlist id (the list= value) */
  id: string;
  title: string;
  channel: string;
  /** Number of songs, when the server reports it */
  count?: number;
  thumb?: string;
}

/** Playlists copied in one save. Long playlists are cut here to keep saving quick. */
export const SAVE_LIMIT = 200;

const DATA_API = "https://www.googleapis.com/youtube/v3";

class NoResults extends Error {}

/** Runs one request on the usual server first, then the others, using whichever answers */
async function onServers<T>(run: (server: string) => Promise<T>, signal?: AbortSignal): Promise<T> {
  const usual = read<string>(LAST_GOOD, SERVERS[0]);
  const others = SERVERS.filter((s) => s !== usual);
  return hedge(
    () => run(usual),
    () =>
      Promise.any(
        others.map(async (server) => {
          const value = await run(server);
          write(LAST_GOOD, server);
          return value;
        }),
      ),
    3500,
  ).catch((err: unknown) => {
    if (signal?.aborted) throw err;
    throw err instanceof AggregateError ? new NoResults() : err;
  });
}

function splitId(url: string | undefined): string {
  return url?.split("list=")[1]?.slice(0, 64) ?? "";
}

export async function searchPlaylists(query: string, signal?: AbortSignal): Promise<YouTubePlaylist[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const key = getYouTubeKey();
  if (key) {
    try {
      const data = await getJson<{
        items: { id: { playlistId: string }; snippet: { title: string; channelTitle: string; thumbnails?: { medium?: { url: string } } } }[];
      }>(`${DATA_API}/search?part=snippet&type=playlist&maxResults=20&q=${encodeURIComponent(q)}&key=${key}`, signal);
      const found = data.items
        .filter((i) => i.id?.playlistId)
        .map((i) => ({
          id: i.id.playlistId,
          title: i.snippet.title,
          channel: i.snippet.channelTitle,
          thumb: i.snippet.thumbnails?.medium?.url,
        }));
      if (found.length) return found;
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }
  const encoded = encodeURIComponent(q);
  return onServers(async (server) => {
    const split = server.indexOf(":");
    const kind = server.slice(0, split);
    const base = server.slice(split + 1);
    let found: YouTubePlaylist[];
    if (kind === "piped") {
      const data = await getJson<{
        items?: { type: string; url: string; name: string; thumbnail?: string; uploaderName?: string | null; videos?: number }[];
      }>(`${base}/search?q=${encoded}&filter=playlists`, signal, 8000);
      found = (data.items ?? [])
        .filter((i) => i.type === "playlist")
        .map((i) => ({
          id: splitId(i.url),
          title: i.name,
          channel: i.uploaderName ?? "YouTube",
          count: typeof i.videos === "number" ? i.videos : undefined,
          thumb: i.thumbnail,
        }));
    } else {
      const data = await getJson<
        { type: string; title: string; playlistId: string; author: string; videoCount?: number; playlistThumbnail?: string }[]
      >(`${base}/api/v1/search?q=${encoded}&type=playlist`, signal, 8000);
      found = data
        .filter((i) => i.type === "playlist")
        .map((i) => ({
          id: i.playlistId,
          title: i.title,
          channel: i.author || "YouTube",
          count: typeof i.videoCount === "number" ? i.videoCount : undefined,
          thumb: i.playlistThumbnail,
        }));
    }
    found = found.filter((p) => /^[\w-]{10,}$/.test(p.id));
    if (!found.length) throw new NoResults();
    return found;
  }, signal);
}

/** The songs in a playlist, in order, up to SAVE_LIMIT */
export async function playlistTracks(id: string, signal?: AbortSignal): Promise<Track[]> {
  const key = getYouTubeKey();
  if (key) {
    try {
      const ids: string[] = [];
      let token = "";
      for (let page = 0; page < 4 && ids.length < SAVE_LIMIT; page++) {
        const data = await getJson<{
          nextPageToken?: string;
          items: { contentDetails: { videoId: string } }[];
        }>(
          `${DATA_API}/playlistItems?part=contentDetails&maxResults=50&playlistId=${encodeURIComponent(id)}${token ? `&pageToken=${token}` : ""}&key=${key}`,
          signal,
        );
        ids.push(...data.items.map((i) => i.contentDetails.videoId));
        token = data.nextPageToken ?? "";
        if (!token) break;
      }
      const tracks = await lookupMany([...new Set(ids)].slice(0, SAVE_LIMIT), signal);
      if (tracks.length) return tracks;
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }
  return onServers(async (server) => {
    const split = server.indexOf(":");
    const kind = server.slice(0, split);
    const base = server.slice(split + 1);
    const found: Track[] = [];
    if (kind === "piped") {
      type Stream = { url: string; title: string; uploaderName: string | null; duration: number; type: string };
      let data = await getJson<{ relatedStreams?: Stream[]; nextpage?: string | null }>(`${base}/playlists/${encodeURIComponent(id)}`, signal, 8000);
      for (let page = 0; page < 12; page++) {
        for (const s of data.relatedStreams ?? []) {
          if (s.type !== "stream" || !(s.duration > 0)) continue;
          const vid = s.url.split("v=")[1]?.slice(0, 11) ?? "";
          if (vid.length === 11) found.push(toTrack(vid, s.title, s.uploaderName ?? "YouTube", s.duration));
        }
        if (!data.nextpage || found.length >= SAVE_LIMIT) break;
        data = await getJson<typeof data>(
          `${base}/nextpage/playlists/${encodeURIComponent(id)}?nextpage=${encodeURIComponent(data.nextpage)}`,
          signal,
          8000,
        );
      }
    } else {
      for (let page = 1; page <= 3 && found.length < SAVE_LIMIT; page++) {
        const data = await getJson<{
          videos?: { videoId: string; title: string; author: string; lengthSeconds: number }[];
        }>(`${base}/api/v1/playlists/${encodeURIComponent(id)}?page=${page}`, signal, 8000);
        const videos = data.videos ?? [];
        for (const v of videos) {
          if (v.lengthSeconds > 0 && v.videoId.length === 11) found.push(toTrack(v.videoId, v.title, v.author, v.lengthSeconds));
        }
        if (videos.length < 100) break;
      }
    }
    // Deleted and private videos come back with placeholder titles: leave them out
    const real = found.filter((t) => !/^\[(deleted|private) video\]$/i.test(t.fullTitle ?? t.title));
    const unique = [...new Map(real.map((t) => [t.id, t])).values()].slice(0, SAVE_LIMIT);
    if (!unique.length) throw new NoResults();
    return unique;
  }, signal);
}
