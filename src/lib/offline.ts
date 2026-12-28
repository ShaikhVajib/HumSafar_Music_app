/**
 * Direct stream addresses behind YouTube videos, resolved through public
 * Piped/Invidious services. Used for ad-free first playback and as the
 * fallback when the embedded player refuses to play.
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
 * The direct audio file behind a YouTube video, asked from the stream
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
