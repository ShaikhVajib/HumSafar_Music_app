import { MusicNotesIcon, PlayIcon, PlusIcon, RadioIcon, ShuffleIcon, type Icon } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SIDE_NAMES, tapeSides, type Tape, type TapeColor } from "../data/tapes";
import { artAt, songCount } from "../lib/format";
import { isGhazal, isShayari, liveSide, radioRankCompare, searchAudius, searchItunes } from "../lib/sources";
import { isReligiousTrack } from "../lib/relevance";
import { playFrom, playNow, playShuffled, toggle, useCurrentTrack, usePlayer } from "../store/player";
import type { Side, Track } from "../types";
import { cn } from "../utils/cn";
import { TrackRow, Trouble, WaitingRows } from "./TrackRow";

/** The playlist hero: artwork, title, blurb and the big Play / Shuffle pills */
export function TapeHead({
  color,
  name,
  blurb,
  art,
  playing,
  icon: Glyph = MusicNotesIcon,
  children,
}: {
  color: TapeColor;
  name: string;
  blurb: string;
  /** Artwork of the first song, shown big like an album cover */
  art?: string;
  /** This list is the one in the player right now */
  playing: "running" | "paused" | false;
  /** Big glyph shown when there is no artwork */
  icon?: Icon;
  children: ReactNode;
}) {
  return (
    <header
      className="px-5 pt-7 pb-6 md:px-8"
      style={{ background: `linear-gradient(180deg, ${color.bg}38 0%, transparent 92%)`, "--focus": color.fg } as React.CSSProperties}
    >
      <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        <span className="block size-[172px] flex-none overflow-hidden rounded-[18px] shadow-[0_16px_40px_rgb(0_0_0/0.25)] sm:size-[196px]">
          {art ? (
            <img src={artAt(art, 400)} alt="" className="size-full object-cover" />
          ) : (
            <span
              className="grid size-full place-items-center"
              style={{ background: `linear-gradient(150deg, ${color.bg} 0%, ${color.deep} 100%)`, color: color.fg }}
            >
              <Glyph size={72} weight="fill" />
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-bold tracking-[0.1em] uppercase" style={{ color: color.deep }}>
            {playing === "running" ? "Now playing" : playing === "paused" ? "Paused" : "Playlist"}
          </p>
          <h1 className="mt-1.5 text-[32px] leading-[1.05] font-extrabold tracking-[-0.02em] break-words sm:text-[40px]">{name}</h1>
          <p className="mt-2 max-w-[52ch] text-[15.5px] leading-snug text-ink-2">{blurb}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">{children}</div>
        </div>
      </div>
    </header>
  );
}

export function HeadButton({
  solid,
  disabled,
  onClick,
  children,
}: {
  color: TapeColor;
  solid?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-full px-5 text-[16px] font-bold transition-all active:scale-[0.97] disabled:opacity-45",
        solid
          ? "bg-accent text-white shadow-[0_8px_22px_rgb(250_45_72/0.4)] hover:bg-accent-deep"
          : "bg-white text-ink shadow-[0_2px_10px_rgb(0_0_0/0.08)] ring-1 ring-ink/10 hover:bg-ink/5",
      )}
    >
      {children}
    </button>
  );
}

type SideState = { status: "loading" | "ready" | "failed"; tracks: Track[] };

function useSide(tape: Tape, side: Side): [SideState, () => void] {
  const fixed = tapeSides(tape.id)?.[side];
  const live = tape.live;
  const [state, setState] = useState<SideState>({ status: "loading", tracks: [] });

  const fetchSide = useCallback(
    (refresh: boolean) => {
      if (!live) return () => undefined;
      let current = true;
      setState({ status: "loading", tracks: [] });
      liveSide(live, side, refresh).then(
        (tracks) => current && setState({ status: "ready", tracks }),
        () => current && setState({ status: "failed", tracks: [] }),
      );
      return () => {
        current = false;
      };
    },
    [live, side],
  );

  useEffect(() => fetchSide(false), [fetchSide]);

  return [fixed ? { status: "ready", tracks: fixed } : state, () => void fetchSide(true)];
}

/** Append dynamically fetched songs to a playlist side, skipping duplicates */
export function mergeExtras(base: Track[], extra?: Track[]): Track[] {
  if (!extra?.length) return base;
  const seenIds = new Set(base.map((t) => t.id));
  const seenTitles = new Set(base.map((t) => `${t.title.toLowerCase()}|${t.artist.toLowerCase()}`));
  const out = [...base];
  for (const t of extra) {
    const k = `${t.title.toLowerCase()}|${t.artist.toLowerCase()}`;
    if (!seenIds.has(t.id) && !seenTitles.has(k)) {
      seenIds.add(t.id);
      seenTitles.add(k);
      out.push(t);
    }
  }
  return out;
}

/** Small deterministic PRNG so one shuffle seed gives one stable order */
function mulberry(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(arr: readonly T[], seed: number): T[] {
  const a = [...arr];
  const rnd = mulberry(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Display order for a side: tracks already on screen keep their place, and
 * newly loaded songs are shuffled in among themselves at the end, so the
 * list only reshuffles when the playlist is opened again or Shuffle is hit.
 */
export function stableOrder(combined: Track[], previousIds: string[] | undefined, seed: number): Track[] {
  const byId = new Map(combined.map((t) => [t.id, t]));
  const kept = (previousIds ?? []).filter((id) => byId.has(id));
  const keptSet = new Set(kept);
  const fresh = combined.filter((t) => !keptSet.has(t.id)).map((t) => t.id);
  const freshShuffled = seededShuffle(fresh, seed + fresh.length);
  return [...kept, ...freshShuffled].map((id) => byId.get(id)!);
}

/** Calm videos the user picked: always first on Side A of Relaxing & Soul */
const CALM_SEED_IDS = ["youtube:pKpDkgWgzk4", "youtube:j_3C0z96GE0", "youtube:hlWiI4xVXKY"];

export function TapeView({ tape }: { tape: Tape }) {
  const [side, setSide] = useState<Side>("A");
  const [aRaw, retryA] = useSide(tape, "A");
  const [bRaw, retryB] = useSide(tape, "B");
  const names = tape.sideNames ?? SIDE_NAMES;

  // ---- dynamic list state -------------------------------------------------
  // 20 on screen first, then infinite batches: scroll to the end (or tap
  // "Load more") and the next batch is fetched and appended, endlessly,
  // until the catalog runs dry. The order shuffles fresh every open.
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const [counts, setCounts] = useState<Record<Side, number>>({ A: 20, B: 20 });
  const [extras, setExtras] = useState<Partial<Record<Side, Track[]>>>({});
  const [extrasLoading, setExtrasLoading] = useState<Partial<Record<Side, boolean>>>({});
  const [exhausted, setExhausted] = useState<Partial<Record<Side, boolean>>>({});

  const orderRef = useRef<Partial<Record<Side, string[]>>>({});
  const batchRef = useRef<Partial<Record<Side, number>>>({});
  const emptyStreakRef = useRef<Partial<Record<Side, number>>>({});
  const fetchingRef = useRef<Partial<Record<Side, boolean>>>({});
  const sentinelRefs = useRef<Partial<Record<Side, HTMLDivElement | null>>>({});
  const extrasRef = useRef(extras);
  extrasRef.current = extras;
  const rawRef = useRef({ A: aRaw.tracks, B: bRaw.tracks });
  rawRef.current = { A: aRaw.tracks, B: bRaw.tracks };

  const audiusQueriesFor = (sd: Side): string[] =>
    tape.live === "bgm"
      ? sd === "A"
        ? ["NCS", "instrumental background", "BGM instrumental", "NCS release", "background music", "gaming background music"]
        : ["electronic beats", "phonk instrumental", "trap instrumental", "dubstep instrumental", "future bass", "edm instrumental"]
      : sd === "A"
        ? ["relaxing piano", "soulful acoustic", "calm ambient", "handpan", "relaxing music", "soft piano"]
        : ["meditation music", "peaceful piano", "healing sounds", "sleep music", "yoga music", "peaceful ambient"];

  const lofiQueriesFor = (sd: Side): string[] =>
    sd === "A"
      ? ["lofi songs", "lofi english songs", "lofi pop songs", "lofi covers", "aesthetic lofi songs", "lofi singer songs"]
      : ["lofi romantic songs", "bollywood lofi songs", "lofi urdu songs", "sad lofi songs", "lofi punjabi songs", "bollywood lofi covers"];

  const ghazalQueriesFor = (sd: Side): string[] =>
    sd === "A"
      ? ["Jagjit Singh ghazal", "Mehdi Hassan ghazal", "ghazal songs", "Talat Aziz ghazal", "Pankaj Udhas ghazal", "best ghazal songs"]
      : ["Ghulam Ali ghazal", "Begum Akhtar ghazal", "Nusrat Fateh Ali Khan ghazal", "Abida Parveen ghazal", "Anup Jalota ghazal", "old evergreen ghazals"];

  const shayariQueriesFor = (sd: Side): string[] =>
    sd === "A"
      ? ["shayari", "urdu shayari", "shayari poetry", "shayari recitation", "sad shayari", "love shayari"]
      : ["romantic shayari", "sad shayari", "love shayari", "deep love shayari", "pain shayari", "shayari album"];

  const queriesFor = (sd: Side) => [
    `${tape.name} ${names[sd]} songs`,
    `${names[sd]} popular songs`,
    `${tape.name} ${names[sd]} hits`,
    `${names[sd]} evergreen songs`,
    `${tape.name} best songs`,
    `${names[sd]} romantic songs`,
  ];

  /** Fetch the next batch of songs for one side and append them */
  const fetchBatch = useCallback(
    async (sd: Side, reveal = false) => {
      if (fetchingRef.current[sd]) return;
      fetchingRef.current[sd] = true;
      setExtrasLoading((prev) => ({ ...prev, [sd]: true }));
      const batch = batchRef.current[sd] ?? 0;
      batchRef.current[sd] = batch + 1;
      const viaAudius = tape.live === "bgm" || tape.live === "calm";
      const queries =
        tape.live === "ghazal"
          ? ghazalQueriesFor(sd)
          : tape.live === "shayari"
            ? shayariQueriesFor(sd)
            : viaAudius
              ? audiusQueriesFor(sd)
              : tape.live === "lofi"
                ? lofiQueriesFor(sd)
                : queriesFor(sd);
      // A random question each batch: revisits keep finding new songs
      const query = queries[Math.floor(Math.random() * queries.length)];
      const offset = Math.floor(batch / queries.length) * 40;
      let found: Track[] = [];
      try {
        found = viaAudius
          ? await searchAudius(query, undefined, 40, offset)
          : await searchItunes(query, undefined, 40, offset);
      } catch {
        found = [];
      }
      if (tape.live === "ghazal") found = found.filter(isGhazal);
      if (tape.live === "shayari") found = found.filter(isShayari);
      if (tape.live !== "ghazal") found = found.filter((t) => !isReligiousTrack(t));
      const current = mergeExtras(rawRef.current[sd], extrasRef.current[sd]);
      const added = mergeExtras(current, found).length - current.length;
      if (found.length) setExtras((prev) => ({ ...prev, [sd]: mergeExtras(prev[sd] ?? [], found) }));
      emptyStreakRef.current[sd] = added ? 0 : (emptyStreakRef.current[sd] ?? 0) + 1;
      if ((emptyStreakRef.current[sd] ?? 0) >= 2) setExhausted((prev) => ({ ...prev, [sd]: true }));
      fetchingRef.current[sd] = false;
      setExtrasLoading((prev) => ({ ...prev, [sd]: false }));
      // Only open the window wider when this batch was asked for at the end
      // of the list; the first batches on open just fill the first 20
      if (reveal) setCounts((c) => ({ ...c, [sd]: c[sd] + 20 }));
    },
    // queriesFor closes over tape + names, both stable per playlist
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tape, names],
  );
  const fetchBatchRef = useRef(fetchBatch);
  fetchBatchRef.current = fetchBatch;

  /** Effective (merged + shuffled-on-open) track lists */
  const aTracks = useMemo(() => {
    const mergedA = mergeExtras(aRaw.tracks, extras.A);
    const cleanA =
      tape.live === "ghazal" || tape.live === "radio" ? mergedA : mergedA.filter((t) => !isReligiousTrack(t));
    const r = stableOrder(cleanA, orderRef.current.A, seed * 31 + 1);
    orderRef.current.A = r.map((t) => t.id);
    if (tape.id === "radio") {
      // Location first: Surat FM brands, then Gujarat, then the rest.
      // The sort is stable, so the shuffled order survives within each tier.
      return [...r].sort(radioRankCompare);
    }
    if (tape.id !== "calm") return r;
    const seeds = r.filter((t) => CALM_SEED_IDS.includes(t.id));
    return seeds.length ? [...seeds, ...r.filter((t) => !CALM_SEED_IDS.includes(t.id))] : r;
  }, [aRaw.tracks, extras.A, seed, tape.id]);
  const bTracks = useMemo(() => {
    const mergedB = mergeExtras(bRaw.tracks, extras.B);
    const cleanB =
      tape.live === "ghazal" || tape.live === "radio" ? mergedB : mergedB.filter((t) => !isReligiousTrack(t));
    const r = stableOrder(cleanB, orderRef.current.B, seed * 31 + 2);
    orderRef.current.B = r.map((t) => t.id);
    return r;
  }, [bRaw.tracks, extras.B, seed]);
  const a: SideState = { status: aRaw.status, tracks: aTracks };
  const b: SideState = { status: bRaw.status, tracks: bTracks };
  const all = [...a.tracks, ...b.tracks];

  const fetchableKind =
    !tape.live || tape.live === "bgm" || tape.live === "lofi" || tape.live === "calm" || tape.live === "ghazal" || tape.live === "shayari";
  const canFetch = (sd: Side) => fetchableKind && !exhausted[sd];

  /** Reveal the next 20, or fetch the next batch if everything is on screen */
  const loadMoreRef = useRef<(sd: Side) => void>(() => undefined);
  loadMoreRef.current = (sd: Side) => {
    if (fetchingRef.current[sd]) return;
    const total = sd === "A" ? aTracks.length : bTracks.length;
    if (counts[sd] < total) {
      setCounts((c) => ({ ...c, [sd]: c[sd] + 20 }));
    } else if (canFetch(sd)) {
      void fetchBatchRef.current(sd, true);
    }
  };

  // Infinite loading: whenever the end of a side scrolls into view, load more
  const checkSentinels = useCallback(() => {
    (["A", "B"] as const).forEach((sd) => {
      const el = sentinelRefs.current[sd];
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) loadMoreRef.current(sd);
    });
  }, []);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(checkSentinels);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [checkSentinels]);
  useEffect(() => {
    checkSentinels();
  }, [aTracks.length, bTracks.length, counts, extrasLoading, checkSentinels]);

  // Fresh shuffle + fresh batches every time a playlist is opened
  useEffect(() => {
    setSeed(Math.floor(Math.random() * 1_000_000_000));
    setCounts({ A: 20, B: 20 });
    setExtras({});
    setExhausted({});
    orderRef.current = {};
    batchRef.current = {};
    emptyStreakRef.current = {};
    if (fetchableKind) {
      void fetchBatchRef.current("A");
      void fetchBatchRef.current("B");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tape.id]);

  const noun = tape.live === "radio" ? "station" : "song";
  const current = useCurrentTrack();
  const running = usePlayer((s) => s.status === "playing");
  const onThisTape = Boolean(current && all.some((t) => t.id === current.id));

  /**
   * Playing a side lines up ONLY that side: the Bollywood side never rolls
   * into the English side (or any other side) when it runs out. The queue
   * always matches the list the listener actually picked.
   */
  const play = (from: Side, at: number) => {
    const list = from === "A" ? a.tracks : b.tracks;
    const track = list[at];
    if (!track) return;
    if (current?.id === track.id) return toggle();
    // A station never ends, so there is nothing to line up behind it
    if (tape.live === "radio") return playNow(track);
    playFrom(list, at);
  };

  /** The side currently on screen (filled by the other side only if empty) */
  const selectedTracks = side === "A" ? a.tracks : b.tracks;
  const selectedSide: Side = selectedTracks.length ? side : side === "A" ? "B" : "A";

  /** Shuffle the visible (selected) side only, and play it shuffled */
  const onShuffle = () => {
    orderRef.current = {};
    setSeed(Math.floor(Math.random() * 1_000_000_000));
    playShuffled(selectedTracks.length ? selectedTracks : all);
  };

  const renderSide = (which: Side, state: SideState, retry: () => void) => (
    <section className={which === "A" ? "side-a" : "side-b"} aria-label={`Side ${which}, ${names[which]}`}>
      <div className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="truncate text-[19px] font-bold">
            <span className="side-name">Side {which} · </span>
            {names[which]}
          </h2>
          <p className="text-[14px] text-ink-2">
            {state.status === "ready" ? songCount(state.tracks, noun) : state.status === "loading" ? "Loading" : "Not available"}
          </p>
        </div>
        {tape.live !== "radio" && (
          <button
            type="button"
            disabled={!state.tracks.length}
            onClick={() => play(which, 0)}
            className="flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-[15px] font-bold text-white shadow-[0_6px_16px_rgb(250_45_72/0.35)] hover:bg-accent-deep disabled:opacity-40"
          >
            <PlayIcon size={14} weight="fill" />
            <span>Play</span>
          </button>
        )}
      </div>
      {state.status === "loading" && <WaitingRows label={`Loading ${names[which]}`} />}
      {state.status === "failed" && (
        <Trouble
          text={`Couldn’t load ${tape.live === "charts" ? "today’s chart" : tape.live === "radio" ? "the station list" : "these songs"}. Check your connection, then try again.`}
          onRetry={retry}
        />
      )}
      {state.status === "ready" && (
        <>
          <ol>
            {state.tracks.slice(0, counts[which]).map((t, i) => (
              <TrackRow key={t.id} track={t} onPlay={() => play(which, i)} />
            ))}
          </ol>
          {(state.tracks.length > counts[which] || canFetch(which) || extrasLoading[which]) && (
            <div
              ref={(el) => {
                sentinelRefs.current[which] = el;
              }}
              className="px-4 pt-2 pb-4"
            >
              <button
                type="button"
                disabled={extrasLoading[which]}
                onClick={() => loadMoreRef.current(which)}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ink/[0.05] text-[15px] font-bold text-ink transition-all hover:bg-ink/[0.09] active:scale-[0.99] disabled:opacity-60"
              >
                <PlusIcon size={17} weight="bold" />
                <span>
                  {extrasLoading[which]
                    ? "Loading more songs…"
                    : state.tracks.length > counts[which]
                      ? `Show more · ${state.tracks.length - counts[which]} loaded`
                      : "Load more songs"}
                </span>
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );

  return (
    <article className="jcard">
      <TapeHead
        color={tape}
        name={tape.name}
        blurb={tape.blurb}
        art={all[0]?.art}
        playing={onThisTape ? (running ? "running" : "paused") : false}
        icon={tape.live === "radio" ? RadioIcon : undefined}
      >
        {tape.live !== "radio" && (
          <>
            <HeadButton color={tape} solid disabled={!all.length} onClick={() => play(selectedSide, 0)}>
              <PlayIcon size={17} weight="fill" />
              <span>Play</span>
            </HeadButton>
            <HeadButton color={tape} disabled={!all.length} onClick={onShuffle}>
              <ShuffleIcon size={17} weight="bold" />
              <span>Shuffle</span>
            </HeadButton>
          </>
        )}
      </TapeHead>

      <div className="flip px-4 pb-4" role="group" aria-label="Choose a side">
        <div className="grid grid-cols-2 gap-1 rounded-full bg-ink/[0.07] p-1">
          {(["A", "B"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={side === s}
              onClick={() => setSide(s)}
              className={cn(
                "min-h-10 rounded-full text-[15.5px] font-semibold transition-all",
                side === s ? "bg-white text-ink shadow-[0_2px_8px_rgb(0_0_0/0.14)]" : "text-ink-2",
              )}
            >
              {names[s]}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-4 mb-6 overflow-hidden rounded-[20px] bg-paper shadow-[0_2px_14px_rgb(0_0_0/0.06)] md:mx-6">
        <div className="sides" data-side={side}>
          {renderSide("A", a, retryA)}
          {renderSide("B", b, retryB)}
        </div>
      </div>
    </article>
  );
}
