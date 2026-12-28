import {
  ArrowLineDownIcon,
  PlayIcon,
  ShuffleIcon,
  SpinnerGapIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { clock } from "../lib/format";
import { formatBytes, listOffline, offlineTrack, type OfflineRecord } from "../lib/offline";
import { go, href } from "../lib/route";
import { useOffline } from "../store/offline";
import { playFrom, playShuffled, toggle, useCurrentTrack, usePlayer } from "../store/player";
import type { Track } from "../types";
import { cn } from "../utils/cn";
import { Artwork } from "./Artwork";
import { Equalizer, Trouble } from "./TrackRow";

/** Songs saved on this device, ready to play anywhere — no connection needed */
export function OfflineView() {
  const [records, setRecords] = useState<OfflineRecord[]>([]);
  const [media, setMedia] = useState(new Map<string, { play: string; art: string | null }>());
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const ids = useOffline((s) => s.ids);
  const remove = useOffline((s) => s.remove);
  const current = useCurrentTrack();
  const running = usePlayer((s) => s.status === "playing");

  useEffect(() => {
    let alive = true;
    const made: string[] = [];
    (async () => {
      try {
        const list = await listOffline();
        if (!alive) return;
        const map = new Map<string, { play: string; art: string | null }>();
        for (const rec of list) {
          const play = URL.createObjectURL(rec.blob);
          made.push(play);
          let art: string | null = null;
          if (rec.artBlob) {
            art = URL.createObjectURL(rec.artBlob);
            made.push(art);
          }
          map.set(rec.id, { play, art });
        }
        setRecords(list);
        setMedia(map);
        setStatus("ready");
      } catch {
        if (alive) setStatus("failed");
      }
    })();
    return () => {
      alive = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [ids, attempt]);

  const tracks: Track[] = [];
  for (const rec of records) {
    const m = media.get(rec.id);
    if (m) tracks.push(offlineTrack(rec, m.play, m.art));
  }
  const total = records.reduce((sum, r) => sum + r.size, 0);

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 pt-6 pb-10 sm:px-6">
      <h1 className="px-2 text-[34px] leading-none font-extrabold tracking-[-0.02em]">Offline Music</h1>
      <p className="mt-2 px-2 text-[15px] text-ink-2">
        {status === "ready"
          ? records.length
            ? `${records.length} ${records.length === 1 ? "song" : "songs"} · ${formatBytes(total)} on this device · plays with no connection`
            : "Songs you save here play even when there is no connection — perfect for traveling."
          : "Songs saved on this device, ready to play anywhere."}
      </p>

      {tracks.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2.5 px-2">
          <button
            type="button"
            onClick={() => playFrom(tracks, 0)}
            className="flex min-h-11 items-center gap-2 rounded-full bg-accent px-6 text-[16px] font-bold text-white shadow-[0_8px_22px_rgb(250_45_72/0.4)] hover:bg-accent-deep"
          >
            <PlayIcon size={16} weight="fill" />
            <span>Play</span>
          </button>
          <button
            type="button"
            onClick={() => playShuffled(tracks)}
            className="flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-[16px] font-bold text-ink shadow-[0_2px_10px_rgb(28_28_30/0.08)] ring-1 ring-black/[0.05] hover:bg-ink/5"
          >
            <ShuffleIcon size={16} weight="bold" />
            <span>Shuffle</span>
          </button>
        </div>
      )}

      <div className="mt-5 px-0 @min-[640px]:px-0">
        {status === "loading" && (
          <div className="flex items-center gap-3 px-2 py-8 text-ink-2" role="status">
            <SpinnerGapIcon size={20} weight="bold" className="animate-spin" />
            <span className="text-[15.5px]">Opening your offline music…</span>
          </div>
        )}

        {status === "failed" && (
          <Trouble text="Could not open your offline music on this device." onRetry={() => setAttempt((n) => n + 1)} />
        )}

        {status === "ready" && records.length === 0 && (
          <div className="overflow-hidden rounded-[26px] bg-white px-6 py-9 text-center shadow-[0_2px_14px_rgb(28_28_30/0.06)]">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent/10 text-accent" aria-hidden="true">
              <ArrowLineDownIcon size={26} weight="bold" />
            </span>
            <p className="mx-auto mt-4 max-w-[42ch] text-[16px] leading-snug text-ink">
              Nothing saved yet. Tap the <span className="font-bold">download icon</span> on any song and it is kept on
              this device — then it plays here even in airplane mode.
            </p>
            <button
              type="button"
              onClick={() => go(href.home)}
              className="mt-5 inline-flex min-h-11 items-center rounded-full bg-accent px-6 text-[16px] font-bold text-white shadow-[0_8px_22px_rgb(250_45_72/0.35)] hover:bg-accent-deep"
            >
              Browse songs
            </button>
          </div>
        )}

        {status === "ready" && records.length > 0 && (
          <div className="overflow-hidden rounded-[26px] bg-white shadow-[0_2px_14px_rgb(28_28_30/0.06)]">
            <ol>
              {records.map((rec, i) => {
                const t = tracks[i];
                if (!t) return null;
                const isCurrent = current?.id === t.id;
                const isRunning = isCurrent && running;
                return (
                  <li key={rec.id} className={cn("row", isCurrent && "bg-accent/[0.07]")} aria-current={isCurrent || undefined}>
                    <button
                      type="button"
                      onClick={() => (isCurrent ? toggle() : playFrom(tracks, i))}
                      aria-label={`${isRunning ? "Pause" : "Play"} ${rec.title} by ${rec.artist}`}
                      className="flex min-w-0 flex-1 items-center gap-3 py-[9px] pl-4 text-left"
                    >
                      <span className="relative flex-none">
                        <Artwork track={t} size={46} />
                        {isCurrent && (
                          <span className="absolute inset-0 grid place-items-center rounded-[8px] bg-black/35">
                            <Equalizer playing={isRunning} />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className={cn("block truncate text-[16.5px]", isCurrent ? "font-semibold text-accent" : "font-medium text-ink")}>
                          {rec.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[14px] text-ink-2">{rec.artist}</span>
                        <span className="mt-0.5 block text-[12.5px] text-ink-2/80">
                          {formatBytes(rec.size)} · saved{" "}
                          {new Date(rec.savedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                        </span>
                      </span>
                    </button>
                    <span className="flex items-center pr-1.5">
                      {rec.duration ? (
                        <span className="pl-1 text-[14px] text-ink-2 tabular-nums">{clock(rec.duration)}</span>
                      ) : null}
                      <button
                        type="button"
                        aria-label={`Remove ${rec.title} from offline music`}
                        onClick={() => void remove(rec.id)}
                        className="grid size-10 place-items-center rounded-full text-ink-2 transition hover:bg-ink/8 hover:text-accent active:scale-95"
                      >
                        <TrashIcon size={18} weight="bold" />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {records.length > 0 && (
          <p className="mt-4 px-2 text-[13.5px] leading-snug text-ink-2">
            Downloads are kept in this browser’s storage on this device only. Removing a song frees its space right
            away.
          </p>
        )}
      </div>
    </div>
  );
}
