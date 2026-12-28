import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { getLyrics, type LyricsSet } from "../lib/lyrics";
import { read, write } from "../lib/storage";
import { seek, useCurrentTrack, usePlayer, useProgress } from "../store/player";
import { cn } from "../utils/cn";

type State = { status: "loading" | "ready" | "none" | "failed"; set: LyricsSet | null };
type Script = keyof LyricsSet;

const SCRIPTS: { key: Script; sign: string; label: string }[] = [
  { key: "latin", sign: "Aa", label: "English letters" },
];

export function LyricsPane() {
  const track = useCurrentTrack();
  const preview = usePlayer((s) => s.preview);
  const [state, setState] = useState<State>({ status: "loading", set: null });
  const [script, setScript] = useState<Script>(() => read("dono.script", "latin"));
  const [attempt, setAttempt] = useState(0);
  const [nudge, setNudge] = useState(0);
  const length = useProgress((s) => s.duration);
  const active = useRef<HTMLLIElement>(null);
  const live = track?.source === "radio";

  useEffect(() => {
    if (!track || live) return;
    let current = true;
    setNudge(0);
    setState({ status: "loading", set: null });
    getLyrics(track).then(
      (set) => current && setState({ status: set ? "ready" : "none", set }),
      () => current && setState({ status: "failed", set: null }),
    );
    return () => {
      current = false;
    };
  }, [track, live, attempt]);

  const { status, set } = state;
  const lyrics = set ? set.latin : null;
  const bothScripts = false;
  // Music videos often have a longer intro than the album version the lyrics were timed to
  const timed = Boolean(lyrics?.timed) && !preview;
  const sameLength = timed && lyrics !== null && Math.abs(length - lyrics.duration) <= 4;
  const [follow, setFollow] = useState(false);
  useEffect(() => setFollow(sameLength), [sameLength]);

  const line = useProgress((s) => {
    if (!follow || !lyrics) return -1;
    let found = -1;
    for (let i = 0; i < lyrics.lines.length; i++) {
      if ((lyrics.lines[i].at ?? Infinity) <= s.position + nudge + 0.2) found = i;
      else break;
    }
    return found;
  });

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    active.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  }, [line]);

  const body = useMemo(() => {
    if (!lyrics) return null;
    return lyrics.lines.map((l, i) => {
      const on = i === line;
      const look = cn(
        "block w-full rounded-[4px] px-3 py-1 text-left text-[19px] leading-snug font-semibold",
        follow ? (on ? "font-bold text-ondeck" : "text-ondeck-2") : "text-ondeck",
      );
      return (
        <li key={i} ref={on ? active : undefined} aria-current={on || undefined}>
          {timed && l.at !== null && l.text ? (
            <button type="button" className={cn(look, "hover:bg-ink/[0.05]")} onClick={() => seek((l.at ?? 0) - nudge)}>
              {l.text}
            </button>
          ) : (
            <span className={cn(look, !l.text && "h-4")}>{l.text}</span>
          )}
        </li>
      );
    });
  }, [lyrics, line, follow, timed, nudge]);

  const say = (text: string, retry = false) => (
    <div className="space-y-3 px-5 py-5 text-[16px] text-ondeck-2">
      <p className="max-w-[40ch]">{text}</p>
      {retry && (
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="min-h-11 rounded-[4px] bg-ondeck px-4 pt-0.5 font-bold text-ink">
          Try again
        </button>
      )}
    </div>
  );

  if (!track) return say("Play a song to see its lyrics.");
  if (live) return say("Live radio doesn’t say which song is on, so there are no lyrics here.");
  if (status === "loading") return say("Looking for lyrics");
  if (status === "failed") return say("The lyrics service didn’t answer.", true);
  if (status === "none" || !lyrics) return say(`No lyrics for ${track.title} yet. They come from LRCLIB, where anyone can add them.`);

  return (
    <>
      {(timed || bothScripts) && (
        <div className="sticky top-0 z-1 flex min-h-12 flex-wrap items-center gap-x-3 bg-deck px-5 text-[15px] text-ondeck-2">
          {timed && (
            <label className="mr-auto flex min-h-11 cursor-pointer items-center gap-2.5">
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} className="tick" />
              <span className="pt-0.5">Follow</span>
            </label>
          )}
          {timed && follow && (
            <span className="flex items-center">
              <button type="button" onClick={() => setNudge((n) => n - 0.5)} aria-label="Lyrics are early, slow them by half a second" className="grid size-10 place-items-center rounded-[4px] hover:bg-ink/[0.06]">
                <MinusIcon size={15} weight="bold" />
              </button>
              <span className="min-w-12 pt-0.5 text-center tabular-nums">{nudge > 0 ? `+${nudge}` : nudge} s</span>
              <button type="button" onClick={() => setNudge((n) => n + 0.5)} aria-label="Lyrics are late, speed them up by half a second" className="grid size-10 place-items-center rounded-[4px] hover:bg-ink/[0.06]">
                <PlusIcon size={15} weight="bold" />
              </button>
            </span>
          )}
          {bothScripts && (
            <span className="flex" role="group" aria-label="Lyrics script">
              {SCRIPTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={script === s.key}
                  aria-label={s.label}
                  title={s.label}
                  onClick={() => {
                    setScript(s.key);
                    write("dono.script", s.key);
                  }}
                  className={cn(
                    "h-9 min-w-10 rounded-[4px] px-2 pt-0.5 text-[16px] font-bold",
                    script === s.key ? "bg-ondeck text-ink" : "hover:bg-ink/[0.06]",
                  )}
                >
                  {s.sign}
                </button>
              ))}
            </span>
          )}
        </div>
      )}
      <ol className="px-2 pt-1 pb-10">{body}</ol>
    </>
  );
}
