import {
  CheckCircleIcon,
  DotsThreeVerticalIcon,
  DownloadSimpleIcon,
  HeartIcon,
  SpinnerGapIcon,
} from "@phosphor-icons/react";
import { clock } from "../lib/format";
import { canDownload } from "../lib/offline";
import { go, href } from "../lib/route";
import { toggleLike, useIsLiked } from "../store/library";
import { useDownloadProgress, useIsOffline, useOffline } from "../store/offline";
import { usePlayer } from "../store/player";
import { openMenu } from "../store/ui";
import type { Track } from "../types";
import { cn } from "../utils/cn";
import { Artwork } from "./Artwork";

interface Props {
  track: Track;
  onPlay: () => void;
  /** Search results show the full upload title and a video-shaped thumbnail */
  detailed?: boolean;
  playlistId?: string;
}

/** The animated bars Apple Music shows on the track that is playing */
export function Equalizer({ playing }: { playing: boolean }) {
  return (
    <span className={cn("eq", !playing && "paused")} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

/** Save-for-offline button: downloads the song, then opens Offline Music */
function OfflineButton({ track }: { track: Track }) {
  const saved = useIsOffline(track.id);
  const progress = useDownloadProgress(track.id);
  const download = useOffline((s) => s.download);
  if (progress !== undefined) {
    return (
      <span
        role="status"
        aria-label={`Downloading ${track.title}`}
        title={`${Math.round(progress * 100)}%`}
        className="grid size-10 place-items-center text-accent"
      >
        <SpinnerGapIcon size={19} weight="bold" className="animate-spin" />
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Saved offline. Open Offline Music" : `Download ${track.title} for offline listening`}
      title={saved ? "Saved offline" : "Download for offline"}
      onClick={() => (saved ? go(href.offline) : void download(track))}
      className="grid size-10 place-items-center rounded-full text-ink-2 transition hover:bg-ink/8 hover:text-ink active:scale-95"
    >
      {saved ? (
        <CheckCircleIcon size={20} weight="fill" className="text-accent" />
      ) : (
        <DownloadSimpleIcon size={18} weight="bold" />
      )}
    </button>
  );
}

export function TrackRow({ track, onPlay, detailed, playlistId }: Props) {
  const current = usePlayer((s) => s.queue[s.index]?.track.id === track.id);
  const playing = usePlayer((s) => s.queue[s.index]?.track.id === track.id && s.status === "playing");
  const liked = useIsLiked(track.id);
  const video = detailed && track.source === "youtube";

  return (
    <li className={cn("row", current && "bg-accent/[0.07]")} aria-current={current || undefined}>
      <button
        type="button"
        onClick={onPlay}
        aria-label={`${playing ? "Pause" : "Play"} ${track.title} by ${track.artist}`}
        aria-current={current || undefined}
        className={cn("flex min-w-0 items-center gap-3 py-[9px] pl-4 text-left", video && "gap-3.5")}
      >
        <span className="relative flex-none">
          <Artwork track={track} size={video ? 54 : 46} wide={video} />
          {current && (
            <span className="absolute inset-0 grid place-items-center rounded-[8px] bg-black/35">
              <Equalizer playing={playing} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span
            className={cn(
              "text-[16.5px]",
              video ? "line-clamp-2 leading-[1.2]" : "block truncate",
              current ? "font-semibold text-accent" : "font-medium text-ink",
            )}
          >
            {video ? (track.fullTitle ?? track.title) : track.title}
          </span>
          <span className="mt-0.5 block truncate text-[14px] text-ink-2">
            {liked && <HeartIcon size={12} weight="fill" className="-mt-0.5 mr-1.5 inline text-accent" aria-label="Liked" />}
            {track.artist}
            {track.film && <span className="pl-2 opacity-80">{track.film}</span>}
          </span>
        </span>
      </button>
      <span className="flex items-center pr-1.5">
        {track.duration ? (
          <span className="pl-1 text-[14px] text-ink-2 tabular-nums">{clock(track.duration)}</span>
        ) : null}
        {canDownload(track) && <OfflineButton track={track} />}
        <button
          type="button"
          aria-pressed={liked}
          aria-label={liked ? `Unlike ${track.title}` : `Like ${track.title}`}
          onClick={() => toggleLike(track)}
          className="hidden size-10 place-items-center rounded-full hover:bg-ink/8 [@media(hover:hover)]:grid"
        >
          <HeartIcon size={18} weight={liked ? "fill" : "regular"} className={liked ? "text-accent" : "text-ink-2"} />
        </button>
        <button
          type="button"
          aria-label={`More for ${track.title}`}
          aria-haspopup="menu"
          onClick={(e) => openMenu({ track, playlistId, anchor: e.currentTarget })}
          className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-ink/8 hover:text-ink"
        >
          <DotsThreeVerticalIcon size={20} weight="bold" />
        </button>
      </span>
    </li>
  );
}

export function WaitingRows({ count = 8, label }: { count?: number; label: string }) {
  return (
    <div role="status" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="row waiting" style={{ animationDelay: `${i * 70}ms` }} aria-hidden="true">
          <span className="flex items-center gap-3 py-[9px] pl-4">
            <span className="size-[46px] flex-none rounded-[8px] bg-ink/10" />
            <span className="flex-1 space-y-2">
              <span className="block h-3 rounded-full bg-ink/10" style={{ width: `${48 + ((i * 17) % 34)}%` }} />
              <span className="block h-2.5 rounded-full bg-ink/8" style={{ width: `${30 + ((i * 23) % 28)}%` }} />
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function Trouble({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="space-y-3 px-4 py-6 text-[16px]">
      <p className="max-w-[48ch] text-ink-2">{text}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-full bg-accent px-5 font-bold text-white shadow-[0_6px_18px_rgb(250_45_72/0.35)] hover:bg-accent-deep"
        >
          Try again
        </button>
      )}
    </div>
  );
}
