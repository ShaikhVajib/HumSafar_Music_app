import { create } from "zustand";
import Hls from "hls.js";
import { artAt, plain, shuffled } from "../lib/format";
import { countRadioPlay, searchItunes } from "../lib/sources";
import { read, write } from "../lib/storage";
import { youtubeAudioUrl } from "../lib/offline";
import { PLAYER_UNREACHABLE, video, YT_STATE } from "../lib/youtube-player";
import { baseTitle, findOnYouTube, leadArtist } from "../lib/youtube-search";
import type { QueueItem, Track } from "../types";
import { remember } from "./library";
import { toast } from "./ui";

type Status = "idle" | "loading" | "playing" | "paused" | "error";
type Repeat = "off" | "all" | "one";

interface PlayerState {
  queue: QueueItem[];
  index: number;
  status: Status;
  /** What is actually making sound: YouTube's player or a plain audio stream */
  kind: "video" | "audio" | null;
  /** The upload that is playing. Chart songs and backups differ from the track's own id. */
  videoId: string | null;
  /** True while a 30-second clip stands in for the full song */
  preview: boolean;
  /** One line about anything the listener should know */
  note: string | null;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: Repeat;
}

interface Saved {
  queue: QueueItem[];
  index: number;
  position: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: Repeat;
}

const KEY = "dono.player";
const MATCHES = "dono.matches";
const saved = read<Partial<Saved>>(KEY, {});
const hasQueue = Boolean(saved.queue?.length);

export const usePlayer = create<PlayerState>(() => ({
  queue: saved.queue ?? [],
  index: hasQueue ? Math.min(saved.index ?? 0, saved.queue!.length - 1) : -1,
  status: hasQueue ? "paused" : "idle",
  kind: null,
  videoId: null,
  preview: false,
  note: null,
  volume: saved.volume ?? 0.8,
  muted: saved.muted ?? false,
  shuffle: saved.shuffle ?? false,
  repeat: saved.repeat ?? "off",
}));

/** Kept apart from the player so a ticking clock doesn't redraw the whole page */
export const useProgress = create<{ position: number; duration: number }>(() => ({
  position: hasQueue ? (saved.position ?? 0) : 0,
  duration: hasQueue ? (saved.queue![Math.min(saved.index ?? 0, saved.queue!.length - 1)]?.track.duration ?? 0) : 0,
}));

const get = usePlayer.getState;
const set = usePlayer.setState;

const currentTrack = (s: PlayerState = get()) => s.queue[s.index]?.track;
export const useCurrentTrack = () => usePlayer((s) => currentTrack(s));

function save() {
  const s = get();
  const from = Math.max(0, s.index - 50);
  const value: Saved = {
    queue: s.queue.slice(from, from + 300),
    index: s.index - from,
    position: useProgress.getState().position,
    volume: s.volume,
    muted: s.muted,
    shuffle: s.shuffle,
    repeat: s.repeat,
  };
  write(KEY, value);
}

let saveTimer = 0;
usePlayer.subscribe(() => {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(save, 400);
});
window.addEventListener("pagehide", save);

// ---- Engine ----

/** HLS streaming helper, alive only while an .m3u8 station plays */
let hls: Hls | null = null;
function detachStream() {
  if (hls) {
    hls.destroy();
    hls = null;
  }
}

const audio = new Audio();
audio.preload = "auto";

/** Goes up with every load, so answers that arrive for an old song are ignored */
let turn = 0;
let tried = new Set<string>();
let searchedAgain = false;
let tapTimer = 0;
/** Fires when a video stays stuck loading (autoplay held back by the host page) */
let videoWatchdog = 0;
/** Songs in a row that wouldn't play in any form */
let misses = 0;
/** Has YouTube played anything on this network yet, and how often has it refused? */
const youtube = { worked: false, refusals: 0 };

const matches = read<Record<string, string>>(MATCHES, {});

audio.volume = get().volume;
audio.muted = get().muted;
video.setVolume(get().volume, get().muted);

function onStarted() {
  window.clearTimeout(videoWatchdog);
  // A late "playing" event from a song the user already paused: ignore it
  // for plain audio. The video engine already filters its own late events,
  // and a play tapped inside the YouTube frame is adopted on purpose.
  if (get().status === "paused" && get().kind !== "video") return;
  const track = currentTrack();
  if (!track) return;
  misses = 0;
  window.clearTimeout(tapTimer);
  const { status, kind, preview, note } = get();
  if (kind === "video") {
    youtube.worked = true;
    youtube.refusals = 0;
  }
  set({ status: "playing", note: preview ? note : null });
  if (status !== "playing") remember(track);
  findNextEarly();
  maybeContinue();
  if (navigator.mediaSession) navigator.mediaSession.playbackState = "playing";
}

/** Chart songs need a lookup before they play. Doing it a song ahead avoids a gap. */
function findNextEarly() {
  const { queue, index } = get();
  for (let step = 1; step <= 3; step++) {
    const upcoming = queue[index + step]?.track;
    if (!upcoming || upcoming.source !== "itunes" || matches[upcoming.id]) continue;
    findOnYouTube(upcoming, new Set()).then(
      (found) => found && keepMatch(upcoming, found.sourceId),
      () => undefined,
    );
  }
}

function keepMatch(track: Track, id: string) {
  matches[track.id] = id;
  write(MATCHES, matches);
}

function onPaused() {
  if (get().status === "playing") set({ status: "paused" });
  if (navigator.mediaSession) navigator.mediaSession.playbackState = "paused";
}

function startVideo(id: string, start = 0) {
  audio.pause();
  detachStream();
  audio.removeAttribute("src");
  audio.load();
  window.clearTimeout(tapTimer);
  set({ kind: "video", videoId: id, preview: false, status: "loading" });
  // The player starts the video on its own. If the browser holds the sound
  // back, the player starts it quietly and turns the sound on once it runs.
  video.load(id, start, true);
  armVideoWatchdog(id);
}

/**
 * If the frame is still stuck loading seconds later (the host page is holding
 * back programmatic autoplay, so no error ever arrives), play the song's
 * direct audio stream through the app player instead. Buffering waits longer.
 */
function armVideoWatchdog(id: string) {
  window.clearTimeout(videoWatchdog);
  const mine = turn;
  videoWatchdog = window.setTimeout(() => {
    const s = get();
    if (mine !== turn || s.kind !== "video" || s.videoId !== id) return;
    if (s.status !== "loading") return;
    if (video.state() === YT_STATE.buffering) {
      armVideoWatchdog(id);
      return;
    }
    void streamFallback(currentTrack(), id);
  }, 7000);
}

/**
 * Plays the song through the app's own audio player using a direct stream
 * address (the same services the offline downloader uses), for when the
 * YouTube frame itself refuses to play here. The 30-second preview remains
 * the last resort when no stream can be found either.
 */
async function streamFallback(track: Track | undefined, videoId: string | null) {
  if (!track) return;
  const mine = turn;
  const candidates = [
    videoId ?? "",
    track.source === "youtube" ? track.sourceId : "",
    ...(track.backups ?? []),
  ].filter((id, i, all) => id && all.indexOf(id) === i);
  for (const id of candidates) {
    try {
      const url = await youtubeAudioUrl(id);
      if (mine !== turn) return;
      startAudio(url, { note: "Playing audio only — video blocked here" });
      return;
    } catch {
      // try the next upload
    }
  }
  if (mine !== turn) return;
  return playPreview(track, "YouTube won’t play here, so this is a 30-second preview.");
}

function startAudio(url: string, options: { start?: number; preview?: boolean; note?: string | null } = {}) {
  video.pause();
  window.clearTimeout(tapTimer);
  set({ kind: "audio", preview: options.preview ?? false, note: options.note ?? null, status: "loading" });
  if (currentTrack()?.source === "radio") {
    const mine = turn;
    tapTimer = window.setTimeout(() => {
      if (mine === turn && get().kind === "audio" && get().status === "loading") stationFailed();
    }, 15000);
  }
  detachStream();
  const playNow = () =>
    audio.play().catch((err: DOMException) => {
      if (err.name === "NotAllowedError") set({ status: "paused", note: "Press play to start." });
    });
  if (/\.m3u8(\?|$)/i.test(url) && !audio.canPlayType("application/vnd.apple.mpegurl") && Hls.isSupported()) {
    // HLS station (e.g. Akashvani): stream it, then press play for us
    const stream = new Hls();
    hls = stream;
    let mediaRetries = 0;
    stream.on(Hls.Events.ERROR, (_evt, data) => {
      if (!data.fatal) return;
      // Flaky station streams often come back on their own: retry a few
      // times before giving up (the 15s tap timer is the final backstop)
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
        stream.startLoad();
        return;
      }
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR && ++mediaRetries <= 2) {
        stream.recoverMediaError();
        return;
      }
      if (currentTrack()?.source === "radio") stationFailed();
      else set({ status: "error", note: "This stream won't play right now." });
    });
    stream.on(Hls.Events.MANIFEST_PARSED, () => {
      if (hls === stream) void playNow();
    });
    stream.loadSource(url);
    stream.attachMedia(audio);
  } else {
    audio.src = url;
    if (options.start) audio.currentTime = options.start;
    void playNow();
  }
}

async function playPreview(track: Track, why: string) {
  const mine = turn;
  let url = track.source === "itunes" ? track.url : undefined;
  if (!url) {
    set({ note: "Getting a 30-second preview instead" });
    const title = baseTitle(track.title);
    const found = await searchItunes(`${title} ${track.film ?? leadArtist(track.artist)}`, undefined, 8).catch(() => []);
    if (mine !== turn) return;
    const words = plain(title).split(" ");
    url = found.find((t) => words.every((w) => plain(t.title).includes(w)))?.url;
  }
  if (url) startAudio(url, { preview: true, note: why });
  else giveUp(track);
}

function stationFailed() {
  detachStream();
  set({ status: "error", kind: null, note: "This station isn’t answering. Try another one, or press play to try again." });
  audio.removeAttribute("src");
  audio.load();
}

function giveUp(track: Track) {
  misses += 1;
  video.pause();
  // If YouTube has refused every song so far, skipping ahead cannot help:
  // stop on this song instead of burning through the queue.
  const limit = !youtube.worked && youtube.refusals > 3 ? 1 : 3;
  if (misses >= limit || get().index >= get().queue.length - 1) {
    misses = 0;
    set({ status: "error", kind: null, note: "This song won’t play right now. Check your connection, then press play to try again." });
    return;
  }
  toast(`${track.title} can’t be played here, so it was skipped`);
  next(true);
}

async function onVideoRefused(code: number) {
  const track = currentTrack();
  const { kind, videoId } = get();
  if (!track || kind !== "video" || !videoId) return;
  const mine = turn;
  tried.add(videoId);
  youtube.refusals += 1;

  if (code === 153 || code === PLAYER_UNREACHABLE) {
    // The frame refused programmatic playback here (host-page autoplay
    // permission held back, origin check failed, or the player script is
    // blocked). Play the song's own audio stream through the app player —
    // the listener still gets the full song and working controls.
    return streamFallback(track, videoId);
  }

  // Once YouTube has refused several times without playing anything, stop knocking on every door
  const hopeless = !youtube.worked && youtube.refusals > 3;
  if (!hopeless) {
    const backup = [track.source === "youtube" ? track.sourceId : "", ...(track.backups ?? [])].find(
      (id) => id && !tried.has(id),
    );
    if (backup) return startVideo(backup);
    if (!searchedAgain) {
      searchedAgain = true;
      set({ status: "loading", note: "That upload is blocked here. Looking for another one" });
      const other = await findOnYouTube(track, tried).catch(() => null);
      if (mine !== turn) return;
      if (other) return startVideo(other.sourceId);
    }
  }
  return streamFallback(track, videoId);
}

async function load(start = 0) {
  const track = currentTrack();
  if (!track) return;
  const mine = ++turn;
  tried = new Set();
  searchedAgain = false;
  window.clearTimeout(tapTimer);
  window.clearTimeout(videoWatchdog);
  useProgress.setState({ position: start, duration: track.duration ?? 0 });
  describeToSystem(track);

  if (track.source === "youtube") return startVideo(track.sourceId, start);

  if (track.source === "itunes") {
    if (matches[track.id]) return startVideo(matches[track.id], start);
    audio.pause();
    video.pause();
    set({ status: "loading", kind: null, preview: false, note: "Finding the full song on YouTube" });
    const full = await findOnYouTube(track, tried).catch(() => null);
    if (mine !== turn) return;
    if (full) {
      keepMatch(track, full.sourceId);
      return startVideo(full.sourceId);
    }
    return playPreview(track, "Couldn’t find the full song on YouTube, so this is a 30-second preview.");
  }

  if (track.source === "radio") countRadioPlay(track.sourceId);
  if (track.url) startAudio(track.url, { start });
  else giveUp(track);
}

video.listen({
  onState(state) {
    if (get().kind !== "video") return;
    if (state === YT_STATE.playing) onStarted();
    else if (state === YT_STATE.paused) onPaused();
    else if (state === YT_STATE.buffering && get().status === "playing") set({ status: "loading" });
    else if (state === YT_STATE.ended && get().status !== "paused") next(true);
  },
  onError: (code) => void onVideoRefused(code),
});

const whenAudio = (run: () => void) => () => {
  if (get().kind === "audio") run();
};
audio.addEventListener("playing", whenAudio(onStarted));
// At the natural end of a track the browser fires "pause" just before
// "ended" (verified: pause@same ms as ended). Ignoring that pause lets
// "ended" below advance to the next track instead of sticking paused
// on the finished one ("pauses after 1 play").
audio.addEventListener(
  "pause",
  whenAudio(() => {
    if (!audio.ended) onPaused();
  }),
);
audio.addEventListener(
  "waiting",
  whenAudio(() => get().status === "playing" && set({ status: "loading" })),
);
audio.addEventListener(
  "ended",
  whenAudio(() => {
    // A track only fires "ended" by finishing (seeking clamps short of the
    // end), so always move on. The "pause" just before it is ignored above.
    next(true);
  }),
);
audio.addEventListener(
  "error",
  whenAudio(() => {
    const track = currentTrack();
    if (!track) return;
    if (track.source === "radio") stationFailed();
    else giveUp(track);
  }),
);

let ticks = 0;
window.setInterval(() => {
  const s = get();
  const { kind, status } = s;
  // Reconcile with the YouTube frame, the only one that knows the real state
  // when events are missed (play() on an already-playing video fires nothing)
  // or the listener taps play/pause inside the frame itself.
  if (kind === "video" && s.videoId && video.id() === s.videoId) {
    const frameState = video.state();
    if (frameState === YT_STATE.playing) {
      if (status !== "playing" && video.wantPlay()) onStarted();
      else if (!video.wantPlay()) video.pause();
    } else if (frameState === YT_STATE.paused && status === "playing") {
      if (Date.now() - video.lastPlayingAt() > 2000) {
        // Paused by a tap inside the frame: follow, and stop wanting play.
        onPaused();
        video.release();
      } else {
        // Refused right after starting: keep trying, show loading.
        set({ status: "loading" });
      }
    }
  }
  if (status !== "playing" || !kind) return;
  const position = kind === "video" ? video.time() : audio.currentTime;
  const length = kind === "video" ? video.duration() : audio.duration;
  const known = currentTrack()?.duration ?? 0;
  useProgress.setState({ position, duration: Number.isFinite(length) && length > 0 ? length : known });
  if (++ticks % 20 === 0) save();
}, 250);

// ---- Lock screen and headset buttons ----

function describeToSystem(track: Track) {
  if (!("mediaSession" in navigator)) return;
  const art = artAt(track.art, 512);
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
    album: track.film ?? "HumSafar",
    artwork: art ? [{ src: art, sizes: "512x512" }] : [],
  });
}

if ("mediaSession" in navigator) {
  const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
    ["play", () => toggle()],
    ["pause", () => toggle()],
    ["previoustrack", () => previous()],
    ["nexttrack", () => next()],
    ["seekto", (e) => e.seekTime !== undefined && seek(e.seekTime)],
  ];
  for (const [name, run] of actions) {
    try {
      navigator.mediaSession.setActionHandler(name, run);
    } catch {
      // Not every browser knows every action
    }
  }
}

// ---- Controls ----

let made = 0;
const item = (track: Track, order: number): QueueItem => ({
  key: `${Date.now().toString(36)}-${made++}`,
  track,
  order,
});

/**
 * "Play all means keep going": a provider that hands over the next chunk of
 * tracks (the next Juz's verses, the next surah's videos, more Aayaat...)
 * whenever playback nears the end of the queue, or null when there is none.
 */
let continuation: (() => Promise<Track[] | null>) | null = null;
let continuationBusy = false;

export function armContinuation(provider: () => Promise<Track[] | null>) {
  continuation = provider;
  continuationBusy = false;
}

function disarmContinuation() {
  continuation = null;
  continuationBusy = false;
}

function maybeContinue() {
  const provider = continuation;
  if (!provider || continuationBusy) return;
  const { queue, index } = get();
  if (index < 0 || queue.length - 1 - index > 2) return;
  continuationBusy = true;
  provider()
    .then((chunk) => {
      continuationBusy = false;
      if (continuation !== provider) return;
      if (!chunk?.length) {
        continuation = null;
        return;
      }
      const s = get();
      if (!s.queue.length) {
        continuation = null;
        return;
      }
      const base = Math.max(...s.queue.map((q) => q.order));
      const items = chunk.map((track, i) => item(track, base + 1 + i));
      set({ queue: [...s.queue, ...items] });
      maybeContinue();
    })
    .catch(() => {
      continuationBusy = false;
    });
}

/** Replaces the queue with a list and starts at the chosen song */
export function playFrom(tracks: Track[], at: number) {
  disarmContinuation();
  const items = tracks.map(item);
  if (get().shuffle) {
    const [first] = items.splice(at, 1);
    set({ queue: [first, ...shuffled(items)], index: 0 });
  } else set({ queue: items, index: at });
  void load();
}

export function playShuffled(tracks: Track[]) {
  if (!tracks.length) return;
  set({ shuffle: true });
  playFrom(tracks, Math.floor(Math.random() * tracks.length));
}

/** Plays one song now and leaves the rest of the queue waiting behind it */
export function playNow(track: Track) {
  const { queue, index } = get();
  const here = queue[index];
  if (here?.track.id === track.id) return toggle();
  disarmContinuation();
  const added = item(track, (here?.order ?? -1) + 0.5);
  set({ queue: [...queue.slice(0, index + 1), added, ...queue.slice(index + 1)], index: index + 1 });
  void load();
}

export function playNext(track: Track) {
  const { queue, index } = get();
  if (index < 0) return playNow(track);
  const added = item(track, queue[index].order + 0.5);
  set({ queue: [...queue.slice(0, index + 1), added, ...queue.slice(index + 1)] });
  toast(`${track.title} plays next`);
}

export function enqueue(track: Track) {
  const { queue, index } = get();
  if (index < 0) return playNow(track);
  const last = Math.max(...queue.map((q) => q.order));
  set({ queue: [...queue, item(track, last + 1)] });
  toast(`${track.title} added to the queue`);
}

export function jumpTo(key: string) {
  const at = get().queue.findIndex((q) => q.key === key);
  if (at < 0) return;
  if (at === get().index) return toggle();
  disarmContinuation();
  set({ index: at });
  void load();
}

/** Moves one upcoming song up or down in the queue (arrange) */
export function moveQueueItem(key: string, dir: -1 | 1) {
  const { queue, index } = get();
  const at = queue.findIndex((q) => q.key === key);
  const to = at + dir;
  if (at < 0 || at <= index || to <= index || to >= queue.length) return;
  const reordered = [...queue];
  const [moved] = reordered.splice(at, 1);
  reordered.splice(to, 0, moved);
  set({ queue: reordered });
}

export function removeFromQueue(key: string) {
  const { queue, index } = get();
  const at = queue.findIndex((q) => q.key === key);
  if (at < 0 || at === index) return;
  set({ queue: queue.filter((q) => q.key !== key), index: at < index ? index - 1 : index });
}

export function clearUpcoming() {
  const { queue, index } = get();
  set({ queue: queue.slice(0, index + 1) });
  toast("Queue cleared", { label: "Undo", run: () => set({ queue, index }) });
}

export function toggle() {
  const { status, kind } = get();
  if (!currentTrack()) return;
  if (status === "playing") {
    if (kind === "video") video.pause();
    else audio.pause();
    set({ status: "paused" });
    return;
  }
  // Still starting up: a tap here means "stop". Silence whichever engine
  // is warming up and cancel any pending lookup, so a late answer cannot
  // start a second song behind the user's back.
  if (status === "loading") {
    turn++;
    window.clearTimeout(tapTimer);
    video.pause();
    audio.pause();
    set({ status: "paused", note: null });
    return;
  }
  // Nothing loaded yet: a restored session, or the last attempt failed
  if (!kind) return void load(useProgress.getState().position);
  set({ status: "loading" });
  if (kind === "video") video.play();
  else audio.play().catch(() => set({ status: "paused" }));
}

export function next(auto = false) {
  const { queue, index, repeat } = get();
  if (!queue.length) return;
  if (auto && repeat === "one") {
    seek(0);
    if (get().kind === "video") video.play();
    else void audio.play().catch(() => undefined);
    return;
  }
  if (index < queue.length - 1) set({ index: index + 1 });
  else if (repeat !== "off" || !auto) set({ index: 0 });
  else {
    useProgress.setState({ position: 0 });
    set({ status: "paused", kind: null });
    return;
  }
  void load();
}

export function previous() {
  const { index } = get();
  if (index < 0) return;
  if (useProgress.getState().position > 4 || index === 0) return seek(0);
  set({ index: index - 1 });
  void load();
}

export function seek(seconds: number) {
  const { kind } = get();
  const { duration } = useProgress.getState();
  const to = Math.max(0, duration ? Math.min(seconds, duration - 0.5) : seconds);
  useProgress.setState({ position: to });
  if (kind === "video") video.seek(to);
  else if (kind === "audio" && Number.isFinite(audio.duration)) audio.currentTime = to;
}

export function setVolume(volume: number) {
  const v = Math.max(0, Math.min(1, volume));
  set({ volume: v, muted: v === 0 });
  audio.volume = v;
  audio.muted = v === 0;
  video.setVolume(v, v === 0);
}

export function toggleMute() {
  const { muted, volume } = get();
  if (muted && volume === 0) return setVolume(0.5);
  set({ muted: !muted });
  audio.muted = !muted;
  video.setVolume(volume, !muted);
}

/** Shuffling reorders what's coming up, so the queue always shows the real order */
export function toggleShuffle() {
  const { shuffle, queue, index } = get();
  if (!shuffle) {
    set({ shuffle: true, queue: [...queue.slice(0, index + 1), ...shuffled(queue.slice(index + 1))] });
    return;
  }
  const here = queue[index];
  const sorted = [...queue].sort((a, b) => a.order - b.order);
  set({ shuffle: false, queue: sorted, index: sorted.indexOf(here) });
}

export function cycleRepeat() {
  const order: Repeat[] = ["off", "all", "one"];
  set({ repeat: order[(order.indexOf(get().repeat) + 1) % 3] });
}
