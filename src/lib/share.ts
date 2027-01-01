import type { Playlist, Track } from "../types";

/** Longest list a share link carries, so the link stays a sensible length */
export const SHARE_LIMIT = 200;

/** Compact form of a playlist: name plus one row per YouTube song */
interface Packed {
  n: string;
  t: [string, string, string, number][];
}

function toBase64Url(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(data: string): string {
  const base64 = data.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(data.length / 4) * 4, "=");
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Packs the YouTube songs of a playlist into a URL-safe string for a share link */
export function packPlaylist(playlist: Playlist): { data: string; shared: number; skipped: number } {
  const songs = playlist.tracks.filter((t) => t.source === "youtube" && /^[\w-]{11}$/.test(t.sourceId));
  const kept = songs.slice(0, SHARE_LIMIT);
  const packed: Packed = {
    n: playlist.name,
    t: kept.map((t) => [t.sourceId, t.title, t.artist, Math.round(t.duration ?? 0)]),
  };
  return {
    data: toBase64Url(JSON.stringify(packed)),
    shared: kept.length,
    skipped: playlist.tracks.length - kept.length,
  };
}

/** Reads a share link back into a playlist name and tracks. Returns null when the link is broken. */
export function unpackPlaylist(data: string): { name: string; tracks: Track[] } | null {
  try {
    const packed = JSON.parse(fromBase64Url(data)) as Packed;
    if (typeof packed.n !== "string" || !Array.isArray(packed.t)) return null;
    const tracks: Track[] = packed.t
      .slice(0, SHARE_LIMIT)
      .filter((row) => Array.isArray(row) && typeof row[0] === "string" && /^[\w-]{11}$/.test(row[0]))
      .map(([sourceId, title, artist, duration]) => ({
        id: `youtube:${sourceId}`,
        source: "youtube",
        sourceId,
        title: String(title),
        artist: String(artist),
        ...(duration ? { duration: Number(duration) } : {}),
      }));
    return { name: packed.n.slice(0, 80), tracks };
  } catch {
    return null;
  }
}
