import { createPortal } from "react-dom";
import {
  ArrowRightIcon,
  ArrowSquareOutIcon,
  CaretDownIcon,
  CaretUpIcon,
  CornersOutIcon,
  DotsThreeIcon,
  DotsThreeVerticalIcon,
  FastForwardIcon,
  HeartIcon,
  PauseIcon,
  PlayIcon,
  RepeatIcon,
  RepeatOnceIcon,
  ShuffleIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SpeakerHighIcon,
  SpeakerLowIcon,
  SpeakerXIcon,
  ListBulletsIcon,
  RewindIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { clock, SOURCE_NAME, spokenTime } from "../lib/format";
import { generateFromContext, suggestAfter } from "../lib/suggest";
import { video } from "../lib/youtube-player";
import { toggleLike, useIsLiked, useLibrary } from "../store/library";
import type { Track } from "../types";
import {
  appendToQueue,
  clearUpcoming,
  cycleRepeat,
  jumpTo,
  moveQueueItem,
  playFrom,
  next,
  previous,
  removeFromQueue,
  seek,
  setVolume,
  toggle,
  toggleMute,
  toggleShuffle,
  useCurrentTrack,
  usePlayer,
  useProgress,
} from "../store/player";
import { usePrefs } from "../store/prefs";
import { closeDeck, openDeck, openMenu, useUi } from "../store/ui";
import { cn } from "../utils/cn";
import { Artwork } from "./Artwork";
import { LyricsPane } from "./LyricsPane";

function Stage() {
  const slot = useRef<HTMLDivElement>(null);
  const track = useCurrentTrack();
  const kind = usePlayer((s) => s.kind);
  const showMusicVideo = usePrefs((s) => s.showMusicVideo);
  const status = usePlayer((s) => s.status);
  // The video itself only shows on this page when the user switched it on;
  // otherwise the artwork thumbnail is shown (the song still plays)
  const showVideo = kind === "video" && showMusicVideo;
  const progress = useProgress((s) => (s.duration ? Math.min(1, s.position / s.duration) : 0));
  useEffect(() => {
    if (slot.current) video.attach(slot.current);
  }, []);

  // The mini player shows this same box, shrunk to a 48px thumbnail (video only;
  // audio gets its own circular thumb in the mini player)
  useLayoutEffect(() => {
    const box = slot.current?.parentElement;
    if (!box) return;
    const measure = () => box.style.setProperty("--mini-scale", String(48 / box.offsetWidth));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);


  // Point on the rounded-rectangle border at this progress (0..1), clockwise
  // from where the SVG rect path starts (top edge, just after the top-left
  // corner), following the corner arcs so the dot stays on the drawn line.
  const dotAt = (p: number) => {
    const o = 1.6;
    const side = 96.8;
    const r = 8;
    const straight = side - 2 * r;
    const arc = (Math.PI / 2) * r;
    const total = 4 * straight + 4 * arc;
    let d = Math.min(1, Math.max(0, p)) * total;
    const past = (len: number) => {
      if (d < len) return false;
      d -= len;
      return true;
    };
    // top edge, left -> right
    if (!past(straight)) return { x: o + r + d, y: o };
    // top-right corner arc, -90deg -> 0deg around (o+side-r, o+r)
    if (!past(arc)) {
      const a = -Math.PI / 2 + (d / arc) * (Math.PI / 2);
      return { x: o + side - r + r * Math.cos(a), y: o + r + r * Math.sin(a) };
    }
    // right edge, top -> bottom
    if (!past(straight)) return { x: o + side, y: o + r + d };
    // bottom-right corner arc, 0deg -> 90deg around (o+side-r, o+side-r)
    if (!past(arc)) {
      const a = (d / arc) * (Math.PI / 2);
      return { x: o + side - r + r * Math.cos(a), y: o + side - r + r * Math.sin(a) };
    }
    // bottom edge, right -> left
    if (!past(straight)) return { x: o + side - r - d, y: o + side };
    // bottom-left corner arc, 90deg -> 180deg around (o+r, o+side-r)
    if (!past(arc)) {
      const a = Math.PI / 2 + (d / arc) * (Math.PI / 2);
      return { x: o + r + r * Math.cos(a), y: o + side - r + r * Math.sin(a) };
    }
    // left edge, bottom -> top
    if (!past(straight)) return { x: o, y: o + side - r - d };
    // top-left corner arc, 180deg -> 270deg around (o+r, o+r)
    const a = Math.PI + (d / arc) * (Math.PI / 2);
    return { x: o + r + r * Math.cos(a), y: o + r + r * Math.sin(a) };
  };
  const dot = dotAt(progress);

  return (
    <div
      className={cn("deck-stage overflow-hidden transition-colors", showVideo ? "bg-black" : "bg-transparent")}
    >
      {/* The frame stays sized even in thumbnail mode (the artwork below
          covers it): a hidden frame may refuse to play at all. */}
      <div ref={slot} className="absolute inset-0" />
      {!showVideo && (
        <div className={cn("absolute inset-0 flex items-center justify-center bg-[var(--color-deck)]", kind === "video" ? "pointer-events-none" : "pointer-events-auto")}>
          {/* Taps fall through to the frame itself: where the host page allows
              no programmatic autoplay, only a tap inside the frame can start it. */}
          <div className="relative aspect-square w-[88%] min-[70rem]:h-[94%] min-[70rem]:w-auto">
            <svg viewBox="-3 -3 106 106" className="absolute inset-0 size-full" aria-hidden="true">
              <defs>
                <linearGradient id="art-trace-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="100">
                  <stop offset="0" stopColor="#f32f5d" />
                  <stop offset="1" stopColor="#ff9500" />
                </linearGradient>
              </defs>
              <rect x="1.6" y="1.6" width="96.8" height="96.8" rx="8" fill="none" stroke="#d3d3df" strokeWidth="1.1" />
              <rect
                x="1.6"
                y="1.6"
                width="96.8"
                height="96.8"
                rx="8"
                fill="none"
                stroke="url(#art-trace-grad)"
                strokeWidth="1.4"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={100}
                strokeDashoffset={100 * (1 - progress)}
              />
              {progress > 0 && progress < 1 && <circle cx={dot.x} cy={dot.y} r="2.6" fill="url(#art-trace-grad)" stroke="#fff" strokeWidth="0.7" />}
            </svg>
            {track?.art ? (
              <div className="absolute inset-[calc(15px_+_1.6%)] overflow-hidden rounded-[20px]">
                <Artwork track={track} size={600} fill className="rounded-none" />
              </div>
            ) : (
              <div className="absolute inset-[calc(15px_+_1.6%)] overflow-hidden rounded-[20px]">
                <img src={`${import.meta.env.BASE_URL}humsafar-logo-gradient.svg`} alt="HumSafar" className="size-full object-cover" />
              </div>
            )}
            {(status === "paused" || status === "error") && (
              <button
                type="button"
                onClick={toggle}
                aria-label="Play"
                className="pointer-events-auto absolute top-1/2 left-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-accent text-white shadow-[0_10px_30px_rgb(250_45_72/0.45)] transition-transform active:scale-90"
              >
                <PlayIcon size={27} weight="fill" className="translate-x-[2px]" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function watchFullScreen() {
  if (usePlayer.getState().kind === "video") void document.querySelector(".deck-stage")?.requestFullscreen?.().catch(() => undefined);
}

/** The artwork's dominant colour, for the mini player's adaptive glow */
function useDominantColor(art: string | undefined): [number, number, number] | null {
  const [color, setColor] = useState<[number, number, number] | null>(null);
  useEffect(() => {
    if (!art) {
      setColor(null);
      return;
    }
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 24;
        c.height = 24;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let i = 0; i < data.length; i += 16) {
          if (data[i + 3] < 128) continue;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          n++;
        }
        if (alive && n) setColor([Math.round(r / n), Math.round(g / n), Math.round(b / n)]);
      } catch {
        if (alive) setColor(null);
      }
    };
    img.onerror = () => {
      if (alive) setColor(null);
    };
    img.src = art;
    return () => {
      alive = false;
    };
  }, [art]);
  return color;
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): string {
  return `${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)}`;
}

/**
 * The song play bar: an atmospheric pill whose glow is tinted by the
 * artwork, with the scrubber and times integrated into the bar itself.
 */
function clampTo(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function MiniBar({ open }: { open: boolean }) {
  const track = useCurrentTrack();
  const status = usePlayer((s) => s.status);
  const preview = usePlayer((s) => s.preview);
  const { position, duration } = useProgress();
  const tint = useDominantColor(track?.art);
  // Drag the pill left or right to shrink it to a small floating bubble
  // floating bubble; drag the bubble anywhere on screen, tap it to
  // bring the full pill back.
  const [bubble, setBubble] = useState<{ x: number; y: number } | null>(null);
  const [bubbleDrag, setBubbleDrag] = useState(false);
  const [dragX, setDragX] = useState(0);
  const dragRef = useRef<{ moved: boolean } | null>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const swallowRef = useRef(false);
  const movedRef = useRef(false);

  if (!track) return null;
  const busy = status === "playing" || status === "loading";
  const live = track.source === "radio";
  const share = duration ? Math.min(1, position / duration) : 0;
  const rgb: [number, number, number] = tint ?? [232, 72, 84];
  const ink: [number, number, number] = [16, 18, 24];
  const bg = `linear-gradient(118deg, rgb(${mixRgb(rgb, ink, 0.62)}) 0%, rgb(${mixRgb(rgb, ink, 0.36)}) 58%, rgb(${mixRgb(rgb, ink, 0.52)}) 135%)`;

  const startDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) return;
    const startX = e.clientX;
    const state = { moved: false };
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 8) state.moved = true;
      if (state.moved) setDragX(dx);
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 8) swallowRef.current = true;
      if (Math.abs(dx) > 64) {
        const top = pillRef.current?.getBoundingClientRect().top ?? 8;
        const size = 52;
        setBubble({
          x: dx > 0 ? window.innerWidth - size - 12 : 12,
          y: clampTo(top, 4, window.innerHeight - size - 4),
        });
      }
      setDragX(0);
      dragRef.current = null;
    };
    dragRef.current = state;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  const swallowClickAfterDrag = (e: ReactMouseEvent) => {
    if (swallowRef.current) {
      swallowRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };
  const startSeekDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const el = progressRef.current;
    if (!el || !duration) return;
    const ratioAt = (clientX: number) => {
      const r = el.getBoundingClientRect();
      return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    };
    seek(ratioAt(e.clientX) * duration);
    const move = (ev: PointerEvent) => seek(ratioAt(ev.clientX) * duration);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  // Minimized bubble: a small artwork circle that floats over the whole
  // screen. Drag it anywhere; tap it to bring the full pill back.
  if (bubble) {
    const size = 52;
    const startBubble = (e: ReactPointerEvent<HTMLButtonElement>) => {
      movedRef.current = false;
      const sx = e.clientX;
      const sy = e.clientY;
      const ox = bubble.x;
      const oy = bubble.y;
      const move = (ev: PointerEvent) => {
        const dx = ev.clientX - sx;
        const dy = ev.clientY - sy;
        if (!movedRef.current && Math.hypot(dx, dy) > 8) {
          movedRef.current = true;
          setBubbleDrag(true);
        }
        if (movedRef.current) {
          setBubble({
            x: clampTo(ox + dx, 4, window.innerWidth - size - 4),
            y: clampTo(oy + dy, 4, window.innerHeight - size - 4),
          });
        }
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        setBubbleDrag(false);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    };
    const bubbleEl = (
      <button
        type="button"
        onPointerDown={startBubble}
        onClick={() => {
          if (movedRef.current) {
            movedRef.current = false;
            return;
          }
          setBubble(null);
        }}
        aria-label={`Show mini player: ${track.title}`}
        className={`deck-mini deck-bubble fixed z-[60] size-[52px] touch-none overflow-hidden rounded-full shadow-[0_8px_20px_rgb(0_0_0/0.35)] ring-2 ring-white/60 active:scale-90${busy ? " deck-bubble-live" : ""}`}
        style={{
          left: bubble.x,
          top: bubble.y,
          transition: bubbleDrag ? "none" : "left 0.35s cubic-bezier(0.2,0.9,0.3,1.1), top 0.35s cubic-bezier(0.2,0.9,0.3,1.1)",
        }}
      >
        <img
          src={track.art ?? `${import.meta.env.BASE_URL}humsafar-logo-gradient.svg`}
          alt=""
          draggable={false}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = `${import.meta.env.BASE_URL}humsafar-logo-gradient.svg`;
          }}
          className="size-full object-cover"
        />
        {busy && duration > 0 && (
          <span className="absolute inset-x-0 bottom-0 h-[3px] bg-white/40" aria-hidden="true">
            <span className="block h-full bg-gradient-to-r from-[#f32f5d] to-[#ff9500]" style={{ width: `${share * 100}%` }} />
          </span>
        )}
      </button>
    );
    // Hidden (not unmounted) while the full player is open, so its spot is kept
    return open ? null : createPortal(bubbleEl, document.body);
  }

  return (
    <div
      ref={pillRef}
      className="deck-mini absolute inset-x-4 top-[6px] flex h-[92px] flex-col overflow-hidden rounded-[24px] px-4 pt-2 pb-2 text-white shadow-[0_12px_32px_rgb(0_0_0/0.35)] ring-1 ring-white/25 select-none"
      style={{
        background: bg,
        transform: dragX ? `translateX(${dragX}px)` : undefined,
        transition: dragX ? "none" : "transform 0.25s ease",
        touchAction: "pan-y",
      }}
      onPointerDown={startDrag}
      onClickCapture={swallowClickAfterDrag}
    >
      <div className="flex min-h-0 min-w-0 flex-1 items-center gap-2.5">
        <img
          src={track.art ?? `${import.meta.env.BASE_URL}humsafar-logo-gradient.svg`}
          alt=""
          draggable={false}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = `${import.meta.env.BASE_URL}humsafar-logo-gradient.svg`;
          }}
          className="size-[46px] flex-none rounded-[12px] object-cover ring-1 ring-white/30"
        />
        <button type="button" onClick={openDeck} className="min-w-0 flex-1 text-left leading-tight" aria-label={`Open the player: ${track.title}`}>
          <span className="block truncate text-[15px] font-bold drop-shadow-[0_1px_2px_rgb(0_0_0/0.35)]">{track.title}</span>
          <span className="mt-0.5 block truncate text-[12px] text-white/75">
            {status === "loading" ? "Loading" : status === "error" ? "Won't play right now" : preview ? "30-second preview" : track.artist}
          </span>
        </button>
        <button
          type="button"
          onClick={() => previous()}
          aria-label="Previous song"
          className="grid size-9 flex-none place-items-center text-white/85 transition-transform active:scale-90"
        >
          <SkipBackIcon size={19} weight="fill" />
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={busy ? "Pause" : "Play"}
          className="grid size-11 flex-none place-items-center rounded-full bg-[linear-gradient(135deg,#fa2d48_0%,#ff9500_130%)] text-white shadow-[0_6px_16px_rgb(250_45_72/0.45)] transition-transform active:scale-90"
        >
          {busy ? <PauseIcon size={19} weight="fill" className={status === "loading" ? "waiting" : undefined} /> : <PlayIcon size={19} weight="fill" className="translate-x-[1px]" />}
        </button>
        <button
          type="button"
          onClick={() => next()}
          aria-label="Next song"
          className="grid size-9 flex-none place-items-center text-white/85 transition-transform active:scale-90"
        >
          <SkipForwardIcon size={19} weight="fill" />
        </button>
        <button
          type="button"
          onClick={(e) => openMenu({ track, anchor: e.currentTarget })}
          aria-label="More options"
          className="grid size-9 flex-none place-items-center text-white/85 transition-transform active:scale-90"
        >
          <DotsThreeIcon size={21} weight="bold" />
        </button>
      </div>
      {!live && duration > 0 && (
        <div className="mt-1 flex-none">
          <div
            ref={progressRef}
            role="slider"
            tabIndex={-1}
            aria-label="Position in song"
            aria-valuemin={0}
            aria-valuemax={Math.floor(duration)}
            aria-valuenow={Math.floor(position)}
            aria-valuetext={`${spokenTime(position)} of ${spokenTime(duration)}`}
            className="relative h-[12px] cursor-pointer touch-none"
            onPointerDown={startSeekDrag}
          >
            <span className="absolute inset-x-0 top-1/2 h-[4px] -translate-y-1/2 overflow-hidden rounded-full bg-white/25" aria-hidden="true">
              <span
                className="block h-full rounded-full"
                style={{ width: `${share * 100}%`, backgroundImage: "linear-gradient(90deg, #f32f5d, #ff9500)" }}
              />
            </span>
            <span
              className="absolute top-1/2 size-[12px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[linear-gradient(135deg,#fa2d48,#ff9500)] shadow-[0_1px_6px_rgb(0_0_0/0.45)] ring-2 ring-white/70"
              style={{ left: `${share * 100}%` }}
              aria-hidden="true"
            />
          </div>
          <div className="mt-[2px] flex items-center justify-between text-[10px] leading-none font-semibold text-white/60 tabular-nums" aria-hidden="true">
            <span>{clock(position)}</span>
            <span>{clock(duration)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function Label() {
  const track = useCurrentTrack();
  const showMusicVideo = usePrefs((s) => s.showMusicVideo);
  const note = usePlayer((s) => s.note);
  const status = usePlayer((s) => s.status);
  const position = useProgress((s) => s.position);
  const duration = useProgress((s) => s.duration);
  const videoId = usePlayer((s) => (s.kind === "video" ? s.videoId : null));
  const liked = useIsLiked(track?.id);
  const link = videoId ? `https://www.youtube.com/watch?v=${videoId}` : track?.link;
  const about = [track?.film, track?.year].filter(Boolean).join(", ") || track?.license || (track?.source === "radio" ? "Live radio" : "");

  if (!track) {
    return (
      <div className="px-5 pt-6 pb-2 text-center">
        <h2 className="text-[22px] leading-tight font-bold tracking-[-0.01em]">Nothing playing yet</h2>
        <p className="mt-1 text-[15.5px] text-ondeck-2">Pick a song from any station and it plays here.</p>
      </div>
    );
  }
  const live = track.source === "radio";
  return (
    <div className="px-6 pt-3">
      {live ? (
        <p className="flex items-center justify-center gap-1.5 text-[12.5px] font-bold tracking-[0.08em] text-accent uppercase">
          <span className="size-2 rounded-full bg-accent" />
          Live · {status === "playing" ? "On air" : status === "loading" ? "Tuning in" : "Stopped"}
        </p>
      ) : (
        <p className="text-center text-[13px] font-medium tabular-nums text-ondeck-2">{clock(position)}</p>
      )}
      <div className="mt-1.5 flex items-start justify-between gap-4">
        <div className="min-w-0 text-left">
          <h2 className="line-clamp-2 text-[26px] leading-[1.12] font-extrabold tracking-[-0.01em]">{track.title}</h2>
          <p className="mt-1 truncate text-[16px] text-ondeck-2">{track.artist}</p>
        </div>
        <div className="max-w-[46%] shrink-0 pt-0.5 text-right">
          {!live && <p className="text-[16px] font-semibold tabular-nums">{clock(duration)}</p>}
          {about && <p className="mt-1 truncate text-[13px] text-ondeck-2/80">{about}</p>}
        </div>
      </div>
      <div className="flex items-center justify-between pt-3">
        <button
          type="button"
          aria-pressed={liked}
          aria-label={liked ? "Unlike this song" : "Like this song"}
          onClick={() => toggleLike(track)}
          className="grid size-11 place-items-center rounded-full transition-all hover:bg-ink/[0.05] active:scale-90"
        >
          <HeartIcon size={24} weight={liked ? "fill" : "regular"} className={liked ? "text-accent" : "text-ink-2"} />
        </button>
        <span className="flex items-center gap-2">
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ink/[0.06] px-3.5 text-[13.5px] font-semibold text-ink-2 hover:bg-ink/10"
            >
              {videoId ? "YouTube" : track.source === "radio" ? "Station website" : SOURCE_NAME[track.source]}
              <ArrowSquareOutIcon size={13} weight="bold" aria-hidden="true" />
            </a>
          )}
          {videoId && showMusicVideo && document.fullscreenEnabled && (
            <button
              type="button"
              aria-label="Watch full screen"
              onClick={watchFullScreen}
              className="grid size-9 place-items-center rounded-full bg-ink/[0.06] text-ink-2 hover:bg-ink/10 active:scale-90"
            >
              <CornersOutIcon size={17} weight="bold" />
            </button>
          )}
        </span>
        <button
          type="button"
          aria-label="More for this song"
          aria-haspopup="menu"
          onClick={(e) => openMenu({ track, anchor: e.currentTarget })}
          className="grid size-11 place-items-center rounded-full text-ink-2 transition-all hover:bg-ink/[0.05] active:scale-90"
        >
          <DotsThreeVerticalIcon size={20} weight="bold" />
        </button>
      </div>
      <p role="status" className={cn("text-[14.5px] leading-snug text-accent-deep", note && "mt-2")}>
        {note}
      </p>
    </div>
  );
}

function SeekBar() {
  const track = useCurrentTrack();
  const { position, duration } = useProgress();
  const [drag, setDrag] = useState<number | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const live = track?.source === "radio";
  const at = drag ?? position;
  const share = duration ? Math.min(1, at / duration) : 0;

  // A decorative waveform in the reference style: bar heights are fixed per
  // song (hashed from its id), the played bars fill with the pink-to-orange
  // gradient, and tapping or dragging the waveform seeks, like the old bar did.
  const bars = useMemo(() => {
    let h = 2166136261;
    const seedStr = track?.id ?? "";
    for (let i = 0; i < seedStr.length; i++) h = Math.imul(h ^ seedStr.charCodeAt(i), 16777619);
    const rnd = () => {
      h = Math.imul(h ^ (h >>> 15), 2246822519);
      h ^= h >>> 13;
      return ((h >>> 0) % 1000) / 1000;
    };
    return Array.from({ length: 56 }, (_, i) => {
      const envelope = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.55));
      return Math.max(6, Math.min(38, Math.round((6 + 30 * envelope) * (0.5 + rnd() * 0.75))));
    });
  }, [track?.id]);

  const ratioAt = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || !duration) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  if (live || !track) return null;

  return (
    <div className="px-6 pt-3">
      <div
        ref={barRef}
        role="slider"
        tabIndex={0}
        aria-label="Position in song"
        aria-valuemin={0}
        aria-valuemax={Math.floor(duration)}
        aria-valuenow={Math.floor(at)}
        aria-valuetext={`${spokenTime(at)} of ${spokenTime(duration)}`}
        className="relative flex h-11 cursor-pointer touch-none items-center gap-[3px] select-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag(ratioAt(e.clientX) * duration);
        }}
        onPointerMove={(e) => drag !== null && setDrag(ratioAt(e.clientX) * duration)}
        onPointerUp={(e) => {
          if (drag === null) return;
          seek(ratioAt(e.clientX) * duration);
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") seek(position + 10);
          else if (e.key === "ArrowLeft") seek(position - 10);
          else if (e.key === "Home") seek(0);
          else if (e.key === "End") seek(duration);
          else return;
          e.preventDefault();
        }}
      >
        <svg className="absolute inset-0 size-full" viewBox="0 0 560 44" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="wave-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#f32f5d" />
              <stop offset="1" stopColor="#ff9500" />
            </linearGradient>
          </defs>
          {bars.map((bh, i) => {
            const played = (i + 0.5) / bars.length <= share;
            return (
              <rect
                key={i}
                x={i * 10 + 1.5}
                y={(44 - bh) / 2}
                width="7"
                height={bh}
                rx="3.5"
                fill={played ? "url(#wave-grad)" : "#d6d6e0"}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function Key({ label, active, onPress, className, children }: { label: string; active?: boolean; onPress: () => void; className?: string; children: ReactNode }) {
  const empty = usePlayer((s) => s.index < 0);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      disabled={empty}
      onClick={onPress}
      className={cn(
        "grid place-items-center rounded-full transition-all active:scale-90 disabled:opacity-40",
        active ? "text-accent" : "text-ondeck-2",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Keys() {
  const status = usePlayer((s) => s.status);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const position = useProgress((s) => s.position);
  const busy = status === "playing" || status === "loading";
  return (
    <div className="flex items-center justify-between px-5 pt-2 pb-1">
      <Key label={shuffle ? "Turn shuffle off" : "Shuffle"} active={shuffle} onPress={toggleShuffle} className="size-11">
        <ShuffleIcon size={20} weight="bold" />
      </Key>
      <Key label="Back 10 seconds" onPress={() => seek(position - 10)} className="size-11">
        <RewindIcon size={23} weight="bold" />
      </Key>
      <Key label="Previous song" onPress={previous} className="size-11 text-ink">
        <SkipBackIcon size={25} weight="fill" />
      </Key>
      <Key
        label={busy ? "Pause" : "Play"}
        onPress={toggle}
        className="size-[62px] bg-accent text-white shadow-[0_14px_32px_rgb(250_45_72/0.45)] hover:bg-accent-deep"
      >
        {busy ? (
          <PauseIcon size={26} weight="fill" className={status === "loading" ? "waiting" : undefined} />
        ) : (
          <PlayIcon size={26} weight="fill" className="translate-x-[1px]" />
        )}
      </Key>
      <Key label="Next song" onPress={() => next()} className="size-11 text-ink">
        <SkipForwardIcon size={25} weight="fill" />
      </Key>
      <Key label="Forward 10 seconds" onPress={() => seek(position + 10)} className="size-11">
        <FastForwardIcon size={23} weight="bold" />
      </Key>
      <Key label={repeat === "off" ? "Repeat the queue" : repeat === "all" ? "Repeat this song" : "Turn repeat off"} active={repeat !== "off"} onPress={cycleRepeat} className="size-11">
        {repeat === "one" ? <RepeatOnceIcon size={20} weight="bold" /> : <RepeatIcon size={20} weight="bold" />}
      </Key>
    </div>
  );
}

function Volume() {
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const level = muted ? 0 : volume;
  const Glyph = level === 0 ? SpeakerXIcon : level < 0.5 ? SpeakerLowIcon : SpeakerHighIcon;
  return (
    // Phones and tablets set volume with their own buttons
    <div className="hidden items-center gap-1 px-4 pt-1 pointer-fine:flex">
      <button type="button" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} className="grid size-10 flex-none place-items-center rounded-full hover:bg-ink/[0.06]">
        <Glyph size={20} weight="bold" />
      </button>
      <input
        type="range"
        className="range"
        min={0}
        max={100}
        value={Math.round(level * 100)}
        aria-label="Volume"
        style={{ "--fill": `${level * 100}%` } as CSSProperties}
        onChange={(e) => setVolume(Number(e.target.value) / 100)}
      />
    </div>
  );
}

/**
 * The bottom of the player, reference style: just the next song, with
 * "See all" opening the full queue and "Lyrics" opening the words.
 */
function NextUpPreview({ onSeeAll, onLyrics }: { onSeeAll: () => void; onLyrics: () => void }) {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const nextItem = queue[index + 1];
  const waiting = Math.max(0, queue.length - index - 1);
  const deckOpen = useUi((s) => s.deckOpen);
  const currentId = queue[index]?.track.id;
  const [suggestions, setSuggestions] = useState<Track[]>([]);
  const [suggestedFor, setSuggestedFor] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  /** Grows a fresh list from this song's own list and queues it behind */
  const generateMore = async () => {
    const cur = queue[index]?.track;
    if (!cur || generating) return;
    setGenerating(true);
    const list = await generateFromContext(cur, queue.map((q) => q.track), new Set(queue.map((q) => q.track.id)));
    setGenerating(false);
    if (list.length) appendToQueue(list);
  };

  // Queue finished: suggest what to play next from the listener's own patterns
  // (their top artists), excluding the queue and recent plays.
  useEffect(() => {
    if (!deckOpen || nextItem || !currentId || suggestedFor === currentId) return;
    const s = usePlayer.getState();
    const cur = s.queue[s.index]?.track;
    if (!cur || cur.source === "radio" || cur.source === "quran") return;
    let alive = true;
    const { recent, liked } = useLibrary.getState();
    suggestAfter(cur, recent, liked, new Set(s.queue.map((q) => q.track.id)), s.queue.map((q) => q.track)).then(
      (list) => {
        if (alive) {
          setSuggestions(list);
          setSuggestedFor(cur.id);
        }
      },
      () => {
        if (alive) setSuggestedFor(cur.id);
      },
    );
    return () => {
      alive = false;
    };
  }, [deckOpen, nextItem, currentId, suggestedFor]);
  return (
    <div className="px-5 pt-4 pb-6">
      <div className="flex items-center justify-between">
        <h3 className="text-[16px] font-bold">
          Next up
          {waiting > 1 && <span className="font-semibold text-ondeck-2"> ({waiting})</span>}
        </h3>
        <span className="flex items-center gap-1">
          <button type="button" onClick={onLyrics} className="min-h-9 rounded-full px-2.5 text-[14px] font-semibold text-accent transition-transform active:scale-95">
            Lyrics
          </button>
          {waiting > 0 && (
            <button
              type="button"
              onClick={onSeeAll}
              aria-label="See all up next"
              className="flex min-h-9 items-center gap-1 rounded-full px-2 text-[14px] font-semibold text-accent transition-transform active:scale-95"
            >
              See all <ArrowRightIcon size={15} weight="bold" />
            </button>
          )}
        </span>
      </div>
      {nextItem ? (
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => jumpTo(nextItem.key)}
            aria-label={`Play ${nextItem.track.title}`}
            className="flex min-w-0 flex-1 items-center gap-3 text-left transition-transform active:scale-[0.99]"
          >
            <Artwork track={nextItem.track} size={46} className="rounded-[10px]" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[12.5px] text-ondeck-2">{nextItem.track.artist}</span>
              <span className="block truncate text-[16px] font-bold">{nextItem.track.title}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => jumpTo(nextItem.key)}
            aria-label={`Play next: ${nextItem.track.title}`}
            className="grid size-10 flex-none place-items-center rounded-full border border-ink/15 text-ink transition-transform active:scale-90"
          >
            <PlayIcon size={16} weight="fill" className="translate-x-[1px]" />
          </button>
        </div>
      ) : suggestions.length > 0 && suggestedFor === currentId ? (
        <>
          <p className="pt-3 text-[13.5px] font-semibold text-ondeck-2">More from this list</p>
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => playFrom(suggestions, 0)}
              aria-label={`Play ${suggestions[0].title}`}
              className="flex min-w-0 flex-1 items-center gap-3 text-left transition-transform active:scale-[0.99]"
            >
              <Artwork track={suggestions[0]} size={46} className="rounded-[10px]" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[12.5px] text-ondeck-2">{suggestions[0].artist}</span>
                <span className="block truncate text-[16px] font-bold">{suggestions[0].title}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => playFrom(suggestions, 0)}
              aria-label={`Play next: ${suggestions[0].title}`}
              className="grid size-10 flex-none place-items-center rounded-full border border-ink/15 text-ink transition-transform active:scale-90"
            >
              <PlayIcon size={16} weight="fill" className="translate-x-[1px]" />
            </button>
          </div>
        </>
      ) : (
        <div className="pt-3">
          <p className="text-[15px] text-ondeck-2">
            {index < 0 ? "Songs you play line up here." : "Nothing lined up after this song."}
          </p>
          {index >= 0 && (
            <button
              type="button"
              disabled={generating}
              onClick={generateMore}
              className="mt-2.5 min-h-10 rounded-full bg-accent px-4 text-[14px] font-bold text-white shadow-[0_6px_16px_rgb(250_45_72/0.35)] transition-all hover:bg-accent-deep active:scale-[0.97] disabled:opacity-50"
            >
              {generating ? "Generating…" : "Generate more songs"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The arrange popup: tap the list icon (or "See all") and the queue opens
 * as a sheet over the player. Arrows move a song up or down, X removes it,
 * tapping a row plays it. The player page itself only ever shows one
 * Next up row by default.
 */
function QueuePopup({ onClose }: { onClose: () => void }) {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const upcoming = queue.slice(index + 1);
  const [generating, setGenerating] = useState(false);

  /** After "Clear queue": builds a new list from the current song's own list */
  const generateNewList = async () => {
    const cur = queue[index]?.track;
    if (!cur || generating) return;
    setGenerating(true);
    const list = await generateFromContext(cur, queue.map((q) => q.track), new Set(queue.map((q) => q.track.id)));
    setGenerating(false);
    if (list.length) appendToQueue(list);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-30">
      <button type="button" aria-label="Close queue" onClick={onClose} className="absolute inset-0 bg-black/35" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Up next queue"
        className="absolute inset-x-0 bottom-0 flex max-h-[74%] flex-col rounded-t-[24px] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-18px_50px_rgb(0_0_0/0.25)]"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-2">
          <div>
            <h3 className="text-[17px] font-bold">
              Up next
              {upcoming.length > 0 && <span className="font-semibold text-ondeck-2"> ({upcoming.length})</span>}
            </h3>
            <p className="mt-0.5 text-[13px] text-ondeck-2">Tap a song to play it · arrows arrange the order</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close queue"
            className="grid size-10 flex-none place-items-center rounded-full hover:bg-ink/[0.06] active:scale-90"
          >
            <XIcon size={18} weight="bold" />
          </button>
        </div>
        {upcoming.length ? (
          <>
            <ol className="overflow-y-auto px-2 pb-2">
              {upcoming.slice(0, 80).map(({ key, track }, i) => (
                <li key={key} className="flex items-center rounded-[12px] hover:bg-ink/[0.05]">
                  <span className="w-7 flex-none text-center text-[13px] font-bold text-ondeck-2 tabular-nums">{i + 1}</span>
                  <button
                    type="button"
                    onClick={() => {
                      jumpTo(key);
                      onClose();
                    }}
                    aria-label={`Play ${track.title}`}
                    className="flex min-w-0 flex-1 items-center gap-3 py-1.5 text-left leading-tight"
                  >
                    <Artwork track={track} size={40} className="rounded-[9px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold">{track.title}</span>
                      <span className="block truncate text-[14px] text-ondeck-2">{track.artist}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={i === 0}
                    onClick={() => moveQueueItem(key, -1)}
                    aria-label={`Move ${track.title} up`}
                    className="grid size-10 flex-none place-items-center rounded-full text-ink-2 transition hover:bg-ink/[0.06] active:scale-90 disabled:opacity-30"
                  >
                    <CaretUpIcon size={17} weight="bold" />
                  </button>
                  <button
                    type="button"
                    disabled={i === upcoming.length - 1}
                    onClick={() => moveQueueItem(key, 1)}
                    aria-label={`Move ${track.title} down`}
                    className="grid size-10 flex-none place-items-center rounded-full text-ink-2 transition hover:bg-ink/[0.06] active:scale-90 disabled:opacity-30"
                  >
                    <CaretDownIcon size={17} weight="bold" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromQueue(key)}
                    aria-label={`Remove ${track.title} from the queue`}
                    className="grid size-10 flex-none place-items-center rounded-full text-ondeck-2 transition hover:bg-ink/[0.06] active:scale-90"
                  >
                    <XIcon size={16} weight="bold" />
                  </button>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={clearUpcoming}
              className="mx-3 mt-1 mb-3 min-h-11 rounded-full px-2 pt-0.5 text-[15px] font-semibold text-ondeck-2 hover:bg-ink/[0.06] hover:text-ondeck"
            >
              Clear queue
            </button>
          </>
        ) : (
          <div className="px-5 pt-2 pb-6">
            <p className="max-w-[38ch] text-[16px] text-ondeck-2">
              {index < 0
                ? "Songs you play line up here."
                : "Nothing lined up. Choose “Add to queue” in any song’s menu, or generate a fresh list from this song."}
            </p>
            {index >= 0 && (
              <button
                type="button"
                disabled={generating}
                onClick={generateNewList}
                className="mt-4 min-h-11 rounded-full bg-accent px-5 text-[15px] font-bold text-white shadow-[0_6px_16px_rgb(250_45_72/0.35)] transition-all hover:bg-accent-deep active:scale-[0.97] disabled:opacity-50"
              >
                {generating ? "Generating your list…" : "Generate new list"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function Deck() {
  const track = useCurrentTrack();
  const kind = usePlayer((s) => s.kind);
  const showMusicVideo = usePrefs((s) => s.showMusicVideo);
  const stageMode = kind === "video" && showMusicVideo ? "video" : "art";
  const open = useUi((s) => s.deckOpen);
  const tab = useUi((s) => s.deckTab);
  const box = useRef<HTMLElement>(null);
  const wasOpen = useRef(false);
  const [queueOpen, setQueueOpen] = useState(false);
  useEffect(() => {
    if (!open) setQueueOpen(false);
  }, [open]);

  useEffect(() => {
    if (open !== wasOpen.current) {
      const target = open ? ".deck-close button" : ".deck-mini button";
      box.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
    }
    wasOpen.current = open;
  }, [open]);

  return (
    <aside ref={box} className="deck" aria-label="Player" data-open={open} data-empty={!track} data-kind={kind} data-mode={stageMode}>
      <div className="deck-close absolute inset-x-0 top-0 flex h-14 items-center justify-between px-2">
        <button type="button" onClick={closeDeck} aria-label="Close the player" className="grid size-12 place-items-center rounded-full active:scale-90">
          <CaretDownIcon size={26} weight="bold" />
        </button>
        <span className="text-[16px] font-semibold">Listening now</span>
        <button
          type="button"
          disabled={!track}
          aria-label="Open the queue"
          onClick={() => setQueueOpen(true)}
          className="grid size-12 place-items-center rounded-full active:scale-90 disabled:opacity-40"
        >
          <ListBulletsIcon size={24} weight="bold" />
        </button>
      </div>
      <Stage />
      <MiniBar open={open} />
      <div className="deck-body flex flex-col">
        <Label />
        <SeekBar />
        <Keys />
        <Volume />
        {tab === "next" && (
          <NextUpPreview
            onSeeAll={() => setQueueOpen(true)}
            onLyrics={() => useUi.setState({ deckTab: "lyrics" })}
          />
        )}
        {tab === "lyrics" && (
          <div className="deck-lyrics min-h-[200px] flex-1 overflow-y-auto">
            <div className="flex items-center justify-between px-5 pt-4 pb-1">
              <h3 className="text-[16px] font-bold">Lyrics</h3>
              <button
                type="button"
                onClick={() => useUi.setState({ deckTab: "next" })}
                className="min-h-9 rounded-full px-3 text-[14px] font-semibold text-accent transition-transform active:scale-95"
              >
                Done
              </button>
            </div>
            <LyricsPane />
          </div>
        )}
      </div>
      {queueOpen && <QueuePopup onClose={() => setQueueOpen(false)} />}
    </aside>
  );
}
