/**
 * Direct stream addresses behind YouTube videos, resolved through public
 * Piped/Invidious services. Used for ad-free first playback and as the
 * fallback when the embedded player refuses to play.
 *
 * Speed matters here: every second spent resolving is a second of silence
 * before the song starts. The services are therefore raced in parallel
 * (fastest answer wins) instead of being tried one after another, results
 * are cached per video, and the player warms the next song's address while
 * the current one plays.
 */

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
  const res = await fetchWithTimeout(`${base}/streams/${videoId}`, 7000);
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
  const res = await fetchWithTimeout(`${base}/api/v1/videos/${videoId}`, 7000);
  if (!res.ok) return null;
  const data = (await res.json()) as { adaptiveFormats?: InvidiousFormat[]; formatStreams?: InvidiousFormat[] };
  const audios = (data.adaptiveFormats ?? []).filter((f) => f.url && (f.type ?? "").startsWith("audio"));
  audios.sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
  const audio = audios.find((f) => (f.type ?? "").includes("mp4")) ?? audios[0];
  if (audio?.url) return audio.url;
  const muxed = (data.formatStreams ?? []).filter((f) => f.url && (f.type ?? "").includes("mp4"));
  return muxed[0]?.url ?? null;
}

const urlCache = new Map<string, string>();
const inflight = new Map<string, Promise<string>>();

/** Drops remembered stream addresses (Settings → Clear cache) */
export function clearAudioCache() {
  urlCache.clear();
}

/** Resolves ahead of time (next song) so pressing play starts instantly */
const warmedHosts = new Set<string>();

export function warmAudioUrl(videoId: string) {
  if (videoId && !urlCache.has(videoId)) {
    void youtubeAudioUrl(videoId)
      .then((url) => {
        // Open the connection to the media host now, so when the track
        // actually starts there is no fresh DNS/TLS handshake in the gap.
        try {
          const origin = new URL(url).origin;
          if (!warmedHosts.has(origin) && typeof document !== "undefined") {
            warmedHosts.add(origin);
            const link = document.createElement("link");
            link.rel = "preconnect";
            link.href = origin;
            document.head.appendChild(link);
          }
        } catch {
          // A warm address without a warm connection is still a win
        }
      })
      .catch(() => undefined);
  }
}

/**
 * The direct audio file behind a YouTube video. All stream services are
 * asked at once and the first good answer wins — usually one fast reply
 * instead of several slow ones in a row.
 */
export async function youtubeAudioUrl(videoId: string): Promise<string> {
  const cached = urlCache.get(videoId);
  if (cached) return cached;
  const pending = inflight.get(videoId);
  if (pending) return pending;

  const job = (async () => {
    const tryOne = async (attempt: () => Promise<string | null>) => {
      const found = await attempt();
      if (!found) throw new Error("no stream");
      return found;
    };
    const piped = PIPED.map((b) => () => pipedFileUrl(b, videoId));
    const invidious = INVIDIOUS.map((b) => () => invidiousFileUrl(b, videoId));
    // Piped pair races immediately; the Invidious pair joins only if Piped
    // has not answered quickly (or has failed outright) — fast in the
    // common case, still covered when a Piped server is down.
    const url = await new Promise<string>((resolve, reject) => {
      let settled = false;
      let invidiousStarted = false;
      const startInvidious = () => {
        if (settled || invidiousStarted) return;
        invidiousStarted = true;
        Promise.any(invidious.map(tryOne)).then(
          (v) => { if (!settled) { settled = true; resolve(v); } },
          (e) => { if (!settled) { settled = true; reject(e); } },
        );
      };
      const timer = window.setTimeout(startInvidious, 1200);
      Promise.any(piped.map(tryOne)).then(
        (v) => { if (!settled) { settled = true; window.clearTimeout(timer); resolve(v); } },
        () => { window.clearTimeout(timer); startInvidious(); },
      );
    });
    urlCache.set(videoId, url);
    return url;
  })();

  inflight.set(videoId, job);
  try {
    return await job;
  } finally {
    inflight.delete(videoId);
  }
}

/**
 * The fastest playable stream among several uploads of the same song.
 * Candidates race together; the first success wins (every candidate is a
 * match for the same song, so any of them sounds identical).
 */
export async function firstAudioUrl(ids: string[]): Promise<{ id: string; url: string } | null> {
  const candidates = ids.filter((id, i, all) => id && all.indexOf(id) === i);
  if (!candidates.length) return null;
  try {
    return await Promise.any(
      candidates.map(async (id) => ({ id, url: await youtubeAudioUrl(id) })),
    );
  } catch {
    return null;
  }
}
