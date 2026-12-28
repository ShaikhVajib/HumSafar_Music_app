import type { Track } from "../types";

/**
 * Songs saved on this device for offline listening.
 * The audio itself lives in IndexedDB as a blob; playback uses a blob URL,
 * so it works with no connection at all.
 */
export interface OfflineRecord {
  /** The original track id (`${source}:${sourceId}`) */
  id: string;
  title: string;
  artist: string;
  film?: string;
  duration?: number;
  source: string;
  sourceId: string;
  link?: string;
  mime: string;
  size: number;
  savedAt: number;
  blob: Blob;
  artBlob: Blob | null;
}

const DB_NAME = "humsafar-offline";
const STORE = "tracks";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** All saved songs, most recently saved first */
export async function listOffline(): Promise<OfflineRecord[]> {
  const db = await openDb();
  const all = await new Promise<OfflineRecord[]>((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result as OfflineRecord[]);
    req.onerror = () => reject(req.error);
  });
  return all.sort((a, b) => b.savedAt - a.savedAt);
}

export async function saveOffline(rec: OfflineRecord): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(rec);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteOffline(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Radio is live, device files are already here, and previews are only snippets */
export function canDownload(track: Track): boolean {
  return track.source !== "radio" && track.source !== "local" && track.source !== "itunes";
}

const PIPED = ["https://api.piped.private.coffee", "https://pipedapi.ducks.party"];
const INVIDIOUS = ["https://invidious.materialio.us", "https://yt.chocolatemoo53.com"];

async function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

interface PipedStream {
  url?: string;
  mimeType?: string;
  bitrate?: number;
  quality?: string;
  videoOnly?: boolean;
}

async function pipedFileUrl(base: string, videoId: string): Promise<string | null> {
  const res = await fetchWithTimeout(`${base}/streams/${videoId}`, 10000);
  if (!res.ok) return null;
  const data = (await res.json()) as { audioStreams?: PipedStream[]; videoStreams?: PipedStream[] };
  const audios = (data.audioStreams ?? []).filter((s) => s.url);
  audios.sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
  const audio = audios.find((s) => s.mimeType?.includes("mp4")) ?? audios[0];
  if (audio?.url) return audio.url;
  const muxed = (data.videoStreams ?? []).filter(
    (s) => s.url && !s.videoOnly && s.mimeType?.includes("mp4") && !(s.quality ?? "").startsWith("LBRY"),
  );
  const video = muxed.find((s) => s.quality === "360p") ?? muxed[0];
  return video?.url ?? null;
}

interface InvidiousFormat {
  url?: string;
  type?: string;
  bitrate?: number;
}

async function invidiousFileUrl(base: string, videoId: string): Promise<string | null> {
  const res = await fetchWithTimeout(`${base}/api/v1/videos/${videoId}`, 10000);
  if (!res.ok) return null;
  const data = (await res.json()) as { adaptiveFormats?: InvidiousFormat[]; formatStreams?: InvidiousFormat[] };
  const audios = (data.adaptiveFormats ?? []).filter((f) => f.url && (f.type ?? "").startsWith("audio"));
  audios.sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
  const audio = audios.find((f) => (f.type ?? "").includes("mp4")) ?? audios[0];
  if (audio?.url) return audio.url;
  const muxed = (data.formatStreams ?? []).filter((f) => f.url && (f.type ?? "").includes("mp4"));
  return muxed[0]?.url ?? null;
}

/**
 * The direct audio file behind a YouTube video, asked from the download
 * services in turn: Piped first (audio-only, else the muxed 360p MP4),
 * then Invidious (audio formats, else a muxed MP4), then Piped once more.
 */
export async function youtubeAudioUrl(videoId: string): Promise<string> {
  const attempts: (() => Promise<string | null>)[] = [
    ...PIPED.map((b) => () => pipedFileUrl(b, videoId)),
    ...INVIDIOUS.map((b) => () => invidiousFileUrl(b, videoId)),
    () => pipedFileUrl(PIPED[0], videoId),
  ];
  for (const attempt of attempts) {
    try {
      const url = await attempt();
      if (url) return url;
    } catch {
      // try the next service
    }
  }
  throw new Error("no audio stream");
}

async function resolveAudioUrl(track: Track): Promise<string> {
  if (track.url) return track.url;
  if (track.source === "youtube") return youtubeAudioUrl(track.sourceId);
  throw new Error("unsupported");
}

async function fetchBlob(url: string, onProgress?: (p: number) => void): Promise<Blob> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 240000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const total = Number(res.headers.get("content-length") ?? 0);
    if (!res.body || !onProgress || !total) return await res.blob();
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let done = 0;
    for (;;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      chunks.push(value);
      done += value.byteLength;
      onProgress(done / total);
    }
    return new Blob(chunks as unknown as BlobPart[]);
  } finally {
    window.clearTimeout(timer);
  }
}

/** Downloads a track's audio (and artwork) onto this device */
export async function downloadTrack(
  track: Track,
  onProgress?: (p: number) => void,
): Promise<OfflineRecord> {
  const url = await resolveAudioUrl(track);
  const blob = await fetchBlob(url, onProgress);
  if (blob.size < 1024) throw new Error("empty file");
  let artBlob: Blob | null = null;
  if (track.art) {
    try {
      artBlob = await fetchBlob(track.art);
    } catch {
      artBlob = null;
    }
  }
  const rec: OfflineRecord = {
    id: track.id,
    title: track.title,
    artist: track.artist,
    film: track.film,
    duration: track.duration,
    source: track.source,
    sourceId: track.sourceId,
    link: track.link,
    mime: blob.type || "audio/mpeg",
    size: blob.size,
    savedAt: Date.now(),
    blob,
    artBlob,
  };
  await saveOffline(rec);
  return rec;
}

/** A saved song as a playable track; the blob URL plays anywhere, even offline */
export function offlineTrack(rec: OfflineRecord, playUrl: string, artUrl?: string | null): Track {
  return {
    id: `offline:${rec.id}`,
    source: "local",
    sourceId: rec.id,
    title: rec.title,
    artist: rec.artist,
    film: rec.film,
    duration: rec.duration,
    art: artUrl ?? undefined,
    url: playUrl,
    link: rec.link,
  };
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 10 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}
