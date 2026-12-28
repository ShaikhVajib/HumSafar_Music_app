/** A thin wrapper around YouTube's official IFrame player. */

interface YTPlayer {
  loadVideoById(id: string, start?: number): void;
  cueVideoById(id: string, start?: number): void;
  cuePlaylist(options: { listType: "playlist"; list: string }): void;
  getPlaylist(): string[] | null;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(v: number): void;
  mute(): void;
  unMute(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getVideoData(): { video_id?: string };
  isMuted(): boolean;
  destroy(): void;
}

interface YTNamespace {
  Player: new (el: HTMLElement, options: Record<string, unknown>) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const YT_STATE = { unstarted: -1, ended: 0, playing: 1, paused: 2, buffering: 3, cued: 5 } as const;

/** Raised when YouTube's player script itself can't be reached */
export const PLAYER_UNREACHABLE = -100;

let api: Promise<YTNamespace> | null = null;

function loadApi(): Promise<YTNamespace> {
  if (api) return api;
  api = new Promise<YTNamespace>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const earlier = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      earlier?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => reject(new Error("blocked"));
    document.head.append(script);
    window.setTimeout(() => reject(new Error("timeout")), 12000);
  });
  api.catch(() => {
    api = null;
  });
  return api;
}

/**
 * Browsers only let sound start without a tap when the page asks them to.
 * Every frame that plays video needs this, or the player shows its own
 * play button and waits to be pressed a second time.
 */
const ALLOW = "autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write";

// Sandboxed frames and local files report an origin of "null", which YouTube rejects
const origin = () => (/^https?:/.test(window.location.origin) ? { origin: window.location.origin } : {});

interface Handlers {
  onState(state: number): void;
  onError(code: number): void;
}

interface Request {
  id: string;
  start: number;
  play: boolean;
}

// The frame lives outside React: moving or re-creating an iframe restarts the video.
const holder = document.createElement("div");
holder.className = "yt-holder";

let player: YTPlayer | null = null;
let ready = false;
let building = false;
let waiting: Request | null = null;
let volume = 80;
let muted = false;
/** The last thing the app asked for: sound and picture running, or not */
let wantPlay = false;
let assistTries = 0;
/** True while the sound is off only to get the video going */
let quiet = false;
let assistTimer = 0;
/** When the app last asked for a pause, when it last asked to play, and when the frame last reported playing */
let lastPauseAt = 0;
let lastPlayCmdAt = 0;
let lastPlayingAt = 0;
/** A "playing" arriving this soon after an app pause is a late event, not a tap in the frame */
const PAUSE_GRACE = 2000;
let handlers: Handlers = { onState: () => undefined, onError: () => undefined };

function applyVolume() {
  if (!player || !ready) return;
  player.setVolume(volume);
  if (muted || quiet) player.mute();
  else player.unMute();
}

/**
 * Sound that starts on its own is only allowed when it starts quiet. If the
 * video is sitting still, start it muted and turn the sound back on as soon as
 * it is playing. That way the app's own play button is enough.
 */
function assist() {
  window.clearTimeout(assistTimer);
  assistTimer = window.setTimeout(() => {
    if (!player || !ready || !wantPlay || assistTries >= 3) return;
    const state = player.getPlayerState();
    // Already running, or on its way: nothing to help with
    if (state === YT_STATE.playing || state === YT_STATE.buffering) return;
    assistTries++;
    quiet = true;
    player.mute();
    player.playVideo();
  }, 1200);
}

function soundBackOn() {
  if (!quiet) return;
  quiet = false;
  if (player && !muted) {
    player.unMute();
    // Some browsers refuse to unmute without a tap inside the frame. Stay
    // "quiet" then, so the next tap anywhere retries (see the listener below).
    if (player.isMuted?.()) quiet = true;
  }
}

function run(req: Request) {
  if (!player) return;
  wantPlay = req.play;
  assistTries = 0;
  if (req.play) {
    lastPauseAt = 0;
    lastPlayCmdAt = Date.now();
    applyVolume();
    player.loadVideoById(req.id, req.start);
    assist();
  } else {
    player.cueVideoById(req.id, req.start);
  }
}

async function build(first: Request) {
  building = true;
  try {
    const YT = await loadApi();
    const slot = document.createElement("div");
    holder.replaceChildren(slot);
    player = new YT.Player(slot, {
      width: "100%",
      height: "100%",
      videoId: first.id,
      playerVars: {
        autoplay: first.play ? 1 : 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        playsinline: 1,
        rel: 0,
        start: Math.floor(first.start),
        ...origin(),
      },
      events: {
        onReady: () => {
          ready = true;
          const frame = holder.querySelector("iframe");
          frame?.setAttribute("title", "YouTube video player");
          frame?.setAttribute("allow", ALLOW);
          applyVolume();
          const req = waiting ?? (first.play ? first : null);
          waiting = null;
          if (req) run(req);
        },
        onStateChange: (e: { data: number }) => {
          if (e.data === YT_STATE.playing) {
            assistTries = 0;
            lastPlayingAt = Date.now();
            if (wantPlay) {
              soundBackOn();
            } else if (Date.now() - lastPauseAt < PAUSE_GRACE) {
              // A late "playing" from a video the app has just paused: stay
              // silent (and re-ask it to pause), and don't tell the app.
              quiet = false;
              player?.mute();
              player?.pauseVideo();
              return;
            } else {
              // The listener tapped YouTube's own play button inside the
              // frame: adopt it as the app's playback instead of fighting it.
              wantPlay = true;
              quiet = false;
              applyVolume();
            }
            handlers.onState(e.data);
          } else if (e.data === YT_STATE.paused) {
            const cmdAgo = Date.now() - lastPlayCmdAt;
            const playedAgo = Date.now() - lastPlayingAt;
            if (wantPlay && cmdAgo > 3000 && playedAgo > 2000) {
              // Paused from inside the frame (a tap on the video) after real
              // playback: follow suit, so nothing restarts it unasked.
              wantPlay = false;
              lastPauseAt = Date.now();
              handlers.onState(e.data);
            } else if (!wantPlay) {
              handlers.onState(e.data);
            }
            // Otherwise the frame refused a play request that is still fresh
            // (autoplay blocked by the host page): stay quiet, keep wanting
            // play, and let the tap retries have their chance.
          } else {
            if (wantPlay && (e.data === YT_STATE.cued || e.data === YT_STATE.unstarted)) {
              // Autoplay was refused and the player is parked on its thumbnail:
              // start it muted, then bring the sound back (see assist()).
              assist();
            }
            handlers.onState(e.data);
          }
        },
        onError: (e: { data: number }) => handlers.onError(e.data),
      },
    });
    // The API builds the iframe synchronously inside the constructor.
    // Hand it the autoplay permission right now, while this same task is
    // still running and before the frame loads: set later (onReady) is too
    // late, the browser has already refused playback and leaves YouTube's
    // own play button sitting on the thumbnail. (Creating the iframe
    // ourselves instead does not work: the API then never gives it a src.)
    const permit = () => {
      const frame = holder.querySelector("iframe");
      if (!frame) return false;
      frame.setAttribute("allow", ALLOW);
      frame.setAttribute("title", "YouTube video player");
      return true;
    };
    if (!permit()) {
      const watch = new MutationObserver(() => {
        if (permit()) watch.disconnect();
      });
      watch.observe(holder, { childList: true, subtree: true });
    }
  } catch {
    if (first.play || waiting?.play) handlers.onError(PLAYER_UNREACHABLE);
    waiting = null;
  } finally {
    building = false;
  }
}

/**
 * The listener's next tap anywhere is a fresh chance to start sound and
 * picture: retry the unmute the browser held back, and restart a video
 * still parked on its thumbnail after autoplay was refused.
 */
document.addEventListener(
  "pointerdown",
  () => {
    if (!player || !ready || !wantPlay) return;
    if (quiet) soundBackOn();
    if (Date.now() - lastPlayCmdAt < 3000) return;
    const state = player.getPlayerState();
    if (state !== YT_STATE.playing && state !== YT_STATE.buffering) {
      assistTries = 0;
      applyVolume();
      player.playVideo();
      assist();
    }
  },
  { capture: true, passive: true },
);

export const video = {
  attach(el: HTMLElement) {
    if (holder.parentElement !== el) el.append(holder);
  },
  listen(next: Handlers) {
    handlers = next;
  },
  /** Load the player ahead of time so the first tap starts a song straight away */
  prepare(id: string, start = 0) {
    if (!player && !building) void build({ id, start, play: false });
  },
  load(id: string, start = 0, play = true) {
    const req = { id, start, play };
    if (player && ready) run(req);
    else if (player || building) waiting = req;
    else void build(req);
  },
  play: () => {
    if (!ready || !player) return;
    wantPlay = true;
    lastPauseAt = 0;
    lastPlayCmdAt = Date.now();
    assistTries = 0;
    applyVolume();
    player.playVideo();
    assist();
  },
  pause: () => {
    wantPlay = false;
    lastPauseAt = Date.now();
    window.clearTimeout(assistTimer);
    // Forget the muted-autoplay trick: if a late "playing" event slips
    // through the buffering race, it must not bring the sound back.
    quiet = false;
    if (waiting) waiting.play = false;
    if (ready && player) {
      // Mute first, then pause: even if the pause is lost while buffering,
      // the old song can never sound over the new one.
      player.mute();
      player.pauseVideo();
    }
  },
  seek: (seconds: number) => ready && player?.seekTo(seconds, true),
  setVolume(next: number, isMuted: boolean) {
    volume = Math.round(next * 100);
    muted = isMuted;
    applyVolume();
  },
  time: () => (ready && player?.getCurrentTime?.()) || 0,
  duration: () => (ready && player?.getDuration?.()) || 0,
  state: () => (ready && player?.getPlayerState ? player.getPlayerState() : YT_STATE.unstarted),
  /** Whether the frame finished building (a tap inside it can still play) */
  ready: () => ready,
  /** Whether the app currently wants sound and picture running */
  wantPlay: () => wantPlay,
  /** The video the frame is loaded with right now, if it can say */
  id: () => {
    try {
      return ready && player ? (player.getVideoData?.().video_id ?? null) : null;
    } catch {
      return null;
    }
  },
  /** When the frame last reported playing (0 = never) */
  lastPlayingAt: () => lastPlayingAt,
  /** Forget the wish to play (the frame was paused by a tap inside it) */
  release: () => {
    wantPlay = false;
    quiet = false;
    lastPauseAt = Date.now();
  },
};

/**
 * Reads the video ids in a public playlist. The official player exposes them once a
 * playlist is cued, so this works without an API key.
 */
export async function playlistIds(list: string): Promise<string[]> {
  const YT = await loadApi();
  const box = document.createElement("div");
  box.className = "yt-offstage";
  const slot = document.createElement("div");
  box.append(slot);
  document.body.append(box);
  let reader: YTPlayer | null = null;
  try {
    return await new Promise<string[]>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("timeout")), 15000);
      const check = () => {
        const ids = reader?.getPlaylist?.();
        if (ids?.length) {
          window.clearTimeout(timer);
          resolve(ids);
        }
      };
      reader = new YT.Player(slot, {
        width: "320",
        height: "200",
        playerVars: { listType: "playlist", list, autoplay: 0, ...origin() },
        events: {
          onReady: () => {
            check();
            reader?.cuePlaylist({ listType: "playlist", list });
          },
          onStateChange: check,
          onError: () => {
            check();
            reject(new Error("unavailable"));
          },
        },
      });
    });
  } finally {
    (reader as YTPlayer | null)?.destroy();
    box.remove();
  }
}
