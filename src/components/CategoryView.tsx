import { PlayIcon, ShuffleIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { findCategory, type CategoryPanel } from "../data/categories";
import { BATCH, loadBatch, seedTracks } from "../lib/categories";
import { plain, songCount } from "../lib/format";
import { isOfficialUpload } from "../lib/relevance";
import { href } from "../lib/route";
import { playFrom, playShuffled, toggle, useCurrentTrack, usePlayer } from "../store/player";
import { usePrefs } from "../store/prefs";
import type { Track } from "../types";
import { cn } from "../utils/cn";
import { CATEGORY_ICON } from "./CategoriesView";
import { QuranParts, RandomAyats, SurahVideos } from "./QuranView";
import { TrackRow, Trouble, WaitingRows } from "./TrackRow";

type Status = "loading" | "ready" | "failed";

/** An empty list that never changes, so the page can compare it safely */
const NO_HIDDEN: string[] = [];

/** Keeps the songs for one category, and asks for twenty more at a time */
function useSongs(source: { queries: string[]; categoryId?: string }, seed: Track[], singer: string | null) {
  const [tracks, setTracks] = useState<Track[]>(seed);
  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const seen = useRef(new Set<string>());
  const batch = useRef(0);
  const alive = useRef(true);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    alive.current = true;
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    seen.current = new Set(seed.map((t) => t.id));
    batch.current = 0;
    setTracks(seed);
    setStatus("loading");

    loadBatch(source, singer, 0, seen.current, ctrl.signal).then(
      (got) => {
        if (!alive.current || ctrl.signal.aborted) return;
        batch.current = 1;
        // Fresh live results lead the list (already shuffled by the
        // loader); the catalogue fillers follow. Both orders are new on
        // every visit, so the list never shows a fixed static top.
        setTracks(got.length ? [...got, ...seed] : seed);
        setStatus(got.length || seed.length ? "ready" : "failed");
      },
      () => alive.current && !ctrl.signal.aborted && setStatus("failed"),
    );

    return () => {
      alive.current = false;
      ctrl.abort();
    };
  }, [source, singer, seed, attempt]);

  const more = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    const ctrl = controller.current ?? new AbortController();
    const got = await loadBatch(source, singer, batch.current, seen.current, ctrl.signal).catch(() => [] as Track[]);
    if (!alive.current) return;
    batch.current += 1;
    if (got.length) setTracks((all) => [...all, ...got]);
    setBusy(false);
  }, [busy, source, singer]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { tracks, status, busy, more, retry };
}

function Chips({
  items,
  value,
  onPick,
  label,
}: {
  items: { id: string; name: string }[];
  value: string | null;
  onPick: (id: string | null) => void;
  label: string;
}) {
  return (
    <div className="px-4 pt-4 @min-[640px]:px-6">
      <div className="flex items-center gap-2">
        <span className="text-[14px] font-bold tracking-[0.08em] text-ink-2 uppercase">{label}</span>
        <span className="h-px flex-1 bg-rule" />
      </div>
      <div className="-mx-1 mt-2.5 flex gap-2 overflow-x-auto px-1 py-3">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onPick(value === item.id ? null : item.id)}
            aria-pressed={value === item.id}
            className={cn(
              "min-h-10 flex-none rounded-full px-4 pt-0.5 text-[15px] font-semibold transition-colors",
              value === item.id ? "bg-ink text-paper" : "bg-white text-ink ring-1 ring-ink/10 hover:bg-ink/5",
            )}
          >
            {item.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Detailed type filters per category: each one re-asks the services with
 *  tighter questions (and re-checks the catalogue seeds with the same word) */
const MOODS: Record<string, string[]> = {
  bollywood: ["Romantic", "Sad", "Party", "Dance"],
  punjabi: ["Bhangra", "Romantic", "Sad", "Party"],
  english: ["Pop", "Romantic", "Sad", "Party"],
  retro: ["Romantic", "Sad", "Party"],
  devotional: ["Krishna", "Ram", "Shiva", "Goddess", "Hanuman"],
  wedding: ["Sangeet", "Baraat", "Haldi", "Reception"],
};

export function CategoryView({ id, panel: panelParam, sub }: { id: string; panel?: string; sub?: number }) {
  const category = findCategory(id);
  // The store must hand back the same list every time, or the page never settles
  const hiddenPanelsMap = usePrefs((s) => s.hiddenPanels);
  const hiddenPanels = hiddenPanelsMap[id] ?? NO_HIDDEN;
  const [panel, setPanel] = useState<string | null>(panelParam ?? null);
  const [singer, setSinger] = useState<string | null>(null);
  const [mood, setMood] = useState<string | null>(null);
  const [officialOnly, setOfficialOnly] = useState(false);

  const panels = category?.panels ?? [];
  const visible = panels.filter((p) => !hiddenPanels.includes(p.id));
  const active: CategoryPanel | null = visible.find((p) => p.id === panel) ?? null;

  // A panel that is switched off while it is open falls back to the general list
  useEffect(() => {
    if (panel && !visible.some((p) => p.id === panel)) setPanel(null);
  }, [panel, hiddenPanels]);

  const source = useMemo(() => {
    if (mood && category) {
      return {
        queries: [
          `${category.name} ${mood} songs`,
          `${mood} ${category.name} songs`,
          `${category.name} ${mood} hits`,
        ],
        categoryId: category.id,
      };
    }
    if (active) return { ...active, categoryId: category?.id };
    return category ? { queries: category.queries, categoryId: category.id } : { queries: [] as string[] };
  }, [active, category, mood]);
  const seed = useMemo(() => {
    let all = category ? seedTracks(category) : [];
    // A panel only ever shows its own kind of track from the catalogue too
    if (active?.seed) {
      const panelSeed = active.seed;
      all = all.filter((t) => panelSeed.test(`${t.title} ${t.artist} ${t.film ?? ""}`));
    }
    if (mood) {
      const word = plain(mood);
      all = all.filter((t) => plain(`${t.title} ${t.artist} ${t.film ?? ""}`).includes(word));
    }
    if (!singer) return all;
    const name = singer.toLowerCase();
    return all.filter((t) => `${t.title} ${t.artist}`.toLowerCase().includes(name));
  }, [category, singer, active, mood]);

  const { tracks, status, busy, more, retry } = useSongs(source, seed, singer);
  /** What the listener actually sees/plays after the detailed filters */
  const shownTracks = officialOnly ? tracks.filter((t) => isOfficialUpload(t)) : tracks;

  const current = useCurrentTrack();
  const running = usePlayer((s) => s.status === "playing");
  const onHere = Boolean(current && shownTracks.some((t) => t.id === current.id));

  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = sentinel.current;
    if (!box) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void more();
      },
      { rootMargin: "400px" },
    );
    watcher.observe(box);
    return () => watcher.disconnect();
  }, [more]);

  if (!category) {
    return (
      <div className="space-y-4 rounded-[6px] bg-paper px-5 py-9">
        <h1 className="text-[24px] font-bold">That category isn’t here</h1>
        <p className="max-w-[46ch] text-[17px] text-ink-2">It may have been renamed or removed.</p>
        <a href={href.categories} className="inline-flex min-h-11 items-center rounded-[4px] bg-ink px-4 pt-0.5 font-bold text-paper">
          All categories
        </a>
      </div>
    );
  }

  const Glyph = CATEGORY_ICON[category.id];
  const quran = active?.kind === "parts" || active?.kind === "ayat" || active?.kind === "surah";
  const panelChips = [
    { id: "all", name: category.id === "islamic" ? "All" : "All songs" },
    ...visible.map((p) => ({ id: p.id, name: p.name })),
  ];

  return (
    <article className="jcard">
      <header
        className="relative px-5 pt-7 pb-6 text-ink @min-[640px]:px-8"
        style={{ background: `linear-gradient(180deg, ${category.color.bg}42 0%, transparent 94%)` }}
      >
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <span
            className="grid size-[104px] flex-none place-items-center rounded-[20px] text-white shadow-[0_14px_34px_rgb(0_0_0/0.22)]"
            style={{ background: `linear-gradient(145deg, ${category.color.bg} 0%, ${category.color.deep} 100%)`, color: category.color.fg }}
          >
            <Glyph size={46} weight="fill" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-bold tracking-[0.1em] uppercase" style={{ color: category.color.deep }}>
              Category
            </p>
            <h1 className="mt-1 text-[32px] leading-[1.05] font-extrabold tracking-[-0.02em] sm:text-[38px]">{category.name}</h1>
            <p className="mt-2 max-w-[54ch] text-[15.5px] leading-snug text-ink-2">{active?.blurb ?? category.blurb}</p>
          </div>
        </div>

        {!quran && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <button
              type="button"
              disabled={!shownTracks.length}
              onClick={() => playFrom(shownTracks, 0)}
              className="flex min-h-11 items-center gap-2 rounded-full bg-accent px-6 text-[16px] font-bold text-white shadow-[0_8px_22px_rgb(250_45_72/0.4)] hover:bg-accent-deep disabled:opacity-45"
            >
              <PlayIcon size={16} weight="fill" />
              <span>Play</span>
            </button>
            <button
              type="button"
              disabled={!shownTracks.length}
              onClick={() => playShuffled(shownTracks)}
              className="flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-[16px] font-bold text-ink shadow-[0_2px_10px_rgb(0_0_0/0.08)] ring-1 ring-ink/10 hover:bg-ink/5 disabled:opacity-45"
            >
              <ShuffleIcon size={16} weight="bold" />
              <span>Shuffle</span>
            </button>
            <span className="text-[14.5px] font-semibold text-ink-2">
              {status === "loading" ? "Loading…" : songCount(shownTracks)}
            </span>
          </div>
        )}
      </header>

      {panels.length > 0 && (
        <div className="border-b border-rule">
          <Chips
            label="Parts of this category"
            items={panelChips}
            value={panel === null ? "all" : panel}
            onPick={(next) => {
              setSinger(null);
              setMood(null);
              setPanel(next === "all" ? null : next);
            }}
          />
        </div>
      )}

      {panel === "parts" && <QuranParts juz={sub} />}
      {panel === "surah" && <SurahVideos initialSurah={sub} />}
      {panel === "ayat" && <RandomAyats />}

      {!quran && (
        <>
          {(active?.singers ?? category.singers).length > 0 && (
            <Chips
              label="Filter by singer"
              items={[
                { id: "all", name: category.id === "islamic" ? "All Reciters" : "All singers" },
                ...(active?.singers ?? category.singers).map((s) => ({ id: s, name: s })),
              ]}
              value={singer ?? "all"}
              onPick={(next) => setSinger(next === "all" ? null : next)}
            />
          )}

          {MOODS[category.id] && (
            <Chips
              label="Type"
              items={[{ id: "all", name: "All types" }, ...(MOODS[category.id] ?? []).map((m) => ({ id: m, name: m }))]}
              value={mood ?? "all"}
              onPick={(next) => {
                setSinger(null);
                setMood(next === "all" ? null : next);
              }}
            />
          )}
          <Chips
            label="Uploads"
            items={[{ id: "official", name: "Official uploads only" }]}
            value={officialOnly ? "official" : null}
            onPick={() => setOfficialOnly((v) => !v)}
          />

          <div className="px-4 pt-5 @min-[640px]:px-6">
            <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_2px_14px_rgb(0_0_0/0.06)]">
              {status === "loading" && <WaitingRows count={6} label={`Loading ${category.name}`} />}
              {status === "failed" && (
                <Trouble
                  text={`Couldn’t reach the music service for ${category.name}. Check your connection, then try again.`}
                  onRetry={retry}
                />
              )}

              {status === "ready" && tracks.length === 0 && (
                <Trouble
                  text={`No songs came back for ${singer ?? category.name}. Try another singer, or try again in a moment.`}
                  onRetry={retry}
                />
              )}

              {shownTracks.length > 0 && (
                <ol>
                  {shownTracks.map((t, i) => (
                    <TrackRow key={t.id} track={t} onPlay={() => (current?.id === t.id ? toggle() : playFrom(shownTracks, i))} />
                  ))}
                </ol>
              )}
              {status === "ready" && tracks.length > 0 && shownTracks.length === 0 && (
                <p className="px-4 py-3 text-[14.5px] text-ink-2">
                  No official uploads among the loaded songs yet — load more, or turn off “Official uploads only”.
                </p>
              )}
            </div>

            {status === "ready" && tracks.length > 0 && (
              <>
                <div className="flex justify-center py-5">
                  <button
                    type="button"
                    onClick={() => void more()}
                    disabled={busy}
                    className="flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 text-[16px] font-bold text-white shadow-[0_8px_22px_rgb(250_45_72/0.35)] hover:bg-accent-deep disabled:opacity-60"
                  >
                    {busy ? <SpinnerGapIcon size={17} weight="bold" className="animate-spin" /> : null}
                    <span>{busy ? "Loading" : `Load ${BATCH} more`}</span>
                  </button>
                </div>
                <div ref={sentinel} aria-hidden="true" />
              </>
            )}
          </div>

          <p className="px-5 pb-7 text-[14.5px] text-ink-2 @min-[640px]:px-8">
            {onHere
              ? running
                ? "This category is in the deck right now."
                : "This category is paused in the deck."
              : "Tap any song to play it. The list keeps filling up as you go down."}
          </p>
        </>
      )}
    </article>
  );
}
