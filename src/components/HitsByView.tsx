import { PlayIcon, PlusIcon, ShuffleIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HitsPerson } from "../data/hitsby";
import { songCount } from "../lib/format";
import { personCard } from "../lib/live-suggest";
import { searchItunes } from "../lib/sources";
import { playFrom, playShuffled, toggle, useCurrentTrack, usePlayer } from "../store/player";
import type { Track } from "../types";
import { HeadButton, mergeExtras, stableOrder } from "./TapeView";
import { TrackRow, Trouble, WaitingRows } from "./TrackRow";

/** Escapes text for use inside a regular expression */
function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * A name the listener added is looked up first. Singers (and anyone who is
 * not an actor) show only songs credited to that name. Actors keep the songs
 * from their films, as the built-in actors do.
 */
function useResolvedPerson(person: HitsPerson): HitsPerson | null {
  const custom = person.id.startsWith("custom-");
  const [resolved, setResolved] = useState<HitsPerson | null>(custom ? null : person);

  useEffect(() => {
    if (!custom) {
      setResolved(person);
      return;
    }
    let live = true;
    setResolved(null);
    void personCard(person.name).then((card) => {
      if (!live) return;
      const actor = Boolean(card && /\b(actor|actress)\b/i.test(card.description));
      setResolved(
        actor
          ? { ...person, kind: "actor" }
          : {
              ...person,
              kind: "singer",
              voiceTest: new RegExp(person.name.toLowerCase().split(/\s+/).map(escapeRe).join("\\s+")),
            },
      );
    });
    return () => {
      live = false;
    };
  }, [person, custom]);

  return resolved;
}

export function HitsByView({ person }: { person: HitsPerson }) {
  const resolved = useResolvedPerson(person);
  if (!resolved) {
    return (
      <article className="jcard">
        <header className="px-5 pt-7 pb-6 md:px-8">
          <h1 className="text-[32px] leading-[1.05] font-extrabold tracking-[-0.02em]">{person.name}</h1>
        </header>
        <WaitingRows label={`Loading ${person.name} hits`} />
      </article>
    );
  }
  return <HitsByBody key={`${resolved.id}-${resolved.kind}`} person={resolved} />;
}

/**
 * One person's hit songs: actors get the blockbusters from their films,
 * singers get songs credited to their own voice. Twenty songs are shown
 * first, then the next batch keeps loading forever (scrolling to the end
 * or tapping "Load more"), in an order shuffled fresh on every open.
 */
function HitsByBody({ person }: { person: HitsPerson }) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [fetched, setFetched] = useState<Track[]>([]);
  const [shown, setShown] = useState(20);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));

  const batchRef = useRef(0);
  const emptyStreakRef = useRef(0);
  const fetchingRef = useRef(false);
  const mountedRef = useRef(true);
  const fetchedRef = useRef<Track[]>([]);
  const orderRef = useRef<string[] | undefined>(undefined);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchBatch = useCallback(
    async (reveal = false) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      if (batchRef.current > 0) setLoadingMore(true);
      const batch = batchRef.current;
      batchRef.current += 1;
      const query = person.queries[batch % person.queries.length];
      const offset = Math.floor(batch / person.queries.length) * 40;
      let found: Track[] = [];
      try {
        found = await searchItunes(query, undefined, 40, offset);
      } catch {
        found = [];
      }
      if (person.voiceTest) {
        const test = person.voiceTest;
        found = found.filter((t) => test.test(`${t.title} ${t.artist}`.toLowerCase()));
      }
      fetchingRef.current = false;
      setLoadingMore(false);
      if (!mountedRef.current) return;
      const merged = mergeExtras(fetchedRef.current, found);
      const added = merged.length - fetchedRef.current.length;
      fetchedRef.current = merged;
      setFetched(merged);
      if (merged.length) setStatus("ready");
      else if (batch >= 1) setStatus("failed");
      emptyStreakRef.current = added ? 0 : emptyStreakRef.current + 1;
      if (emptyStreakRef.current >= 2) setExhausted(true);
      if (reveal) setShown((s) => s + 20);
    },
    [person],
  );
  const fetchBatchRef = useRef(fetchBatch);
  fetchBatchRef.current = fetchBatch;

  const resetAndLoad = useCallback(() => {
    batchRef.current = 0;
    emptyStreakRef.current = 0;
    fetchedRef.current = [];
    orderRef.current = undefined;
    setFetched([]);
    setShown(20);
    setExhausted(false);
    setStatus("loading");
    void (async () => {
      await fetchBatchRef.current(false);
      await fetchBatchRef.current(false);
    })();
  }, []);

  // Two different searches up front, so the first screen is a mix of hits
  useEffect(() => {
    resetAndLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person.id]);

  /** Display order: shuffles fresh every open, then stays put while loading */
  const tracks = useMemo(() => {
    const ordered = stableOrder(fetched, orderRef.current, seed * 31 + 1);
    orderRef.current = ordered.map((t) => t.id);
    return ordered;
  }, [fetched, seed]);

  const loadMoreRef = useRef<() => void>(() => undefined);
  loadMoreRef.current = () => {
    if (fetchingRef.current) return;
    if (shown < tracks.length) setShown((s) => s + 20);
    else if (!exhausted) void fetchBatchRef.current(true);
  };

  // Infinite loading: fetch when the end of the list nears the screen
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || status !== "ready") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMoreRef.current();
      },
      { rootMargin: "700px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [status, tracks.length, shown, exhausted]);

  const current = useCurrentTrack();
  const running = usePlayer((s) => s.status === "playing");
  const onThisList = Boolean(current && tracks.some((t) => t.id === current.id));
  const kindLine = person.kind === "actor" ? "Film hits" : "Own voice hits";

  const playAt = (at: number) => {
    const track = tracks[at];
    if (!track) return;
    if (current?.id === track.id) void toggle();
    else playFrom(tracks, at);
  };

  const onShuffle = () => {
    orderRef.current = undefined;
    setSeed(Math.floor(Math.random() * 1_000_000_000));
    playShuffled(tracks);
  };

  return (
    <article className="jcard">
      <header
        className="px-5 pt-7 pb-6 md:px-8"
        style={{ background: `linear-gradient(180deg, ${person.color.bg}38 0%, transparent 92%)` }}
      >
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <span className="block size-[172px] flex-none overflow-hidden rounded-full shadow-[0_16px_40px_rgb(0_0_0/0.25)] ring-1 ring-black/[0.06] sm:size-[196px]">
            {person.face ? (
              <img src={person.face} alt={person.name} className="size-full object-cover" />
            ) : (
              <span
                className="grid size-full place-items-center"
                style={{ background: `linear-gradient(145deg, ${person.color.bg}, ${person.color.deep})`, color: person.color.fg }}
                aria-hidden="true"
              >
                <span className="text-[64px] font-black">
                  {person.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                </span>
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-bold tracking-[0.1em] uppercase" style={{ color: person.color.deep }}>
              {onThisList ? (running ? "Now playing" : "Paused") : "Hits by"}
            </p>
            <h1 className="mt-1.5 text-[32px] leading-[1.05] font-extrabold tracking-[-0.02em] break-words sm:text-[40px]">{person.name}</h1>
            <p className="mt-2 max-w-[52ch] text-[15.5px] leading-snug text-ink-2">{person.blurb}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
              <HeadButton color={person.color} solid disabled={!tracks.length} onClick={() => playAt(0)}>
                <PlayIcon size={17} weight="fill" />
                <span>Play</span>
              </HeadButton>
              <HeadButton color={person.color} disabled={!tracks.length} onClick={onShuffle}>
                <ShuffleIcon size={17} weight="bold" />
                <span>Shuffle</span>
              </HeadButton>
            </div>
          </div>
        </div>
      </header>

      <section aria-label={`${person.name} ${kindLine}`} className="mx-4 mb-6 overflow-hidden rounded-[20px] bg-paper shadow-[0_2px_14px_rgb(0_0_0/0.06)] md:mx-6">
        <div className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
          <div className="min-w-0 flex-1 leading-tight">
            <h2 className="truncate text-[19px] font-bold">{kindLine}</h2>
            <p className="text-[14px] text-ink-2">
              {status === "ready" ? songCount(tracks, "song") : status === "loading" ? "Loading" : "Not available"}
            </p>
          </div>
          <button
            type="button"
            disabled={!tracks.length}
            onClick={() => playAt(0)}
            className="flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-[15px] font-bold text-white shadow-[0_6px_16px_rgb(250_45_72/0.35)] hover:bg-accent-deep disabled:opacity-40"
          >
            <PlayIcon size={14} weight="fill" />
            <span>Play</span>
          </button>
        </div>

        {status === "loading" && <WaitingRows label={`Loading ${person.name} hits`} />}
        {status === "failed" && (
          <Trouble text={`Couldn’t load ${person.name}’s hits. Check your connection, then try again.`} onRetry={resetAndLoad} />
        )}
        {status === "ready" && (
          <>
            <ol>
              {tracks.slice(0, shown).map((t, i) => (
                <TrackRow key={t.id} track={t} onPlay={() => playAt(i)} />
              ))}
            </ol>
            {(tracks.length > shown || !exhausted || loadingMore) && (
              <div ref={sentinelRef} className="px-4 pt-2 pb-4">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => loadMoreRef.current()}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ink/[0.05] text-[15px] font-bold text-ink transition-all hover:bg-ink/[0.09] active:scale-[0.99] disabled:opacity-60"
                >
                  <PlusIcon size={17} weight="bold" />
                  <span>
                    {loadingMore
                      ? "Loading more songs…"
                      : tracks.length > shown
                        ? `Show more · ${tracks.length - shown} loaded`
                        : "Load more songs"}
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </article>
  );
}
