import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { EVERY_TRACK } from "../data/tapes";
import { plain, songCount } from "../lib/format";
import { searchAudius, searchItunes, searchJamendo, searchRadio } from "../lib/sources";
import { playlistIds } from "../lib/youtube-player";
import { lookupMany, lookupVideo, parseYouTubeLink, searchYouTube } from "../lib/youtube-search";
import { playFrom, playNow } from "../store/player";
import { openDialog } from "../store/ui";
import type { Source, Track } from "../types";
import { cn } from "../utils/cn";
import { TrackRow, Trouble, WaitingRows } from "./TrackRow";
import { SearchField } from "./TopBar";

interface Provider {
  key: Source;
  name: string;
  about: string;
  run: (query: string, signal: AbortSignal) => Promise<Track[]>;
  failed: string;
  /** Left out of "All sources" because the service limits how often it can be asked */
  onRequest?: boolean;
}

const PROVIDERS: Provider[] = [
  {
    key: "youtube",
    name: "YouTube",
    about: "Full songs and videos",
    run: searchYouTube,
    failed:
      "YouTube search isn’t answering right now. Try again, paste a YouTube link in the search box, or add your own free search key in Settings.",
  },
  {
    key: "itunes",
    name: "iTunes",
    about: "Plays the full song from YouTube when there’s a match, otherwise a 30-second preview",
    run: searchItunes,
    failed: "iTunes didn’t answer. Wait a few seconds, then try again.",
  },
  {
    key: "audius",
    name: "Audius",
    about: "Full songs, remixes and mashups from independent artists",
    run: searchAudius,
    failed: "Audius didn’t answer. Try again in a moment.",
  },
  {
    key: "jamendo",
    name: "Jamendo",
    about: "Full songs, free to share under Creative Commons",
    run: searchJamendo,
    failed: "Jamendo didn’t answer. It only allows about 10 searches a day, so you may have used today’s.",
    onRequest: true,
  },
  {
    key: "radio",
    name: "Radio",
    about: "Stations on air now",
    run: searchRadio,
    failed: "The station list didn’t answer. Try again in a moment.",
  },
];

type Result = { status: "loading" | "ready" | "failed"; tracks: Track[] };

const cache = new Map<string, Track[]>();

function useResults(provider: Provider, query: string): [Result, () => void] {
  const key = `${provider.key}:${query.toLowerCase()}`;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result>({ status: "loading", tracks: [] });

  useEffect(() => {
    const known = cache.get(key);
    if (known) {
      setResult({ status: "ready", tracks: known });
      return;
    }
    const ctrl = new AbortController();
    setResult({ status: "loading", tracks: [] });
    provider.run(query, ctrl.signal).then(
      (tracks) => {
        cache.set(key, tracks);
        if (!ctrl.signal.aborted) setResult({ status: "ready", tracks });
      },
      () => {
        if (!ctrl.signal.aborted) setResult({ status: "failed", tracks: [] });
      },
    );
    return () => ctrl.abort();
  }, [key, provider, query, attempt]);

  return [result, useCallback(() => setAttempt((n) => n + 1), [])];
}

function Group({ title, about, action, children }: { title: string; about?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="mb-4 overflow-hidden rounded-[20px] bg-paper shadow-[0_2px_14px_rgb(0_0_0/0.06)]">
      <div className="flex min-h-[58px] items-center justify-between gap-4 px-4 py-3">
        <div className="leading-tight">
          <h2 className="text-[19px] font-bold">{title}</h2>
          {about && <p className="mt-0.5 text-[14px] text-ink-2">{about}</p>}
        </div>
        {action}
      </div>
      <div className="border-t border-rule">{children}</div>
    </section>
  );
}

interface GroupProps {
  provider: Provider;
  query: string;
  alone: boolean;
  onShowAll: () => void;
  /** Tells the page whether this source came up empty, so it can say so once for all of them */
  onEmpty: (key: Source, empty: boolean) => void;
}

function ProviderGroup({ provider, query, alone, onShowAll, onEmpty }: GroupProps) {
  const [{ status, tracks }, retry] = useResults(provider, query);
  const empty = status === "ready" && !tracks.length;
  useEffect(() => onEmpty(provider.key, empty), [onEmpty, provider.key, empty]);
  if (empty && !alone) return null;
  const few = provider.key === "youtube" ? 8 : 5;
  const shown = alone ? tracks : tracks.slice(0, few);

  return (
    <Group
      title={provider.name}
      about={provider.about}
      action={
        !alone && tracks.length > few ? (
          <button type="button" onClick={onShowAll} className="min-h-11 flex-none rounded-[4px] px-3 pt-0.5 text-[15px] font-bold hover:bg-ink/8">
            Show all {tracks.length}
          </button>
        ) : undefined
      }
    >
      {status === "loading" && <WaitingRows count={alone ? 8 : 4} label={`Searching ${provider.name}`} />}
      {status === "failed" && <Trouble text={provider.failed} onRetry={retry} />}
      {empty && (
        <Trouble text={`Nothing on ${provider.name} for “${query}”. Try a shorter search, or another source.`} />
      )}
      <ol>
        {shown.map((t) => (
          <TrackRow key={t.id} track={t} detailed onPlay={() => playNow(t)} />
        ))}
      </ol>
    </Group>
  );
}

function LinkResult({ link }: { link: { video: string | null; list: string | null } }) {
  const { video, list } = link;
  const [state, setState] = useState<Result>({ status: "loading", tracks: [] });
  const [wantList, setWantList] = useState(!video);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => setWantList(!video), [video, list]);

  useEffect(() => {
    const ctrl = new AbortController();
    setState({ status: "loading", tracks: [] });
    const job =
      wantList && list
        ? playlistIds(list).then((ids) => lookupMany(ids.slice(0, 200), ctrl.signal))
        : video
          ? lookupVideo(video, ctrl.signal).then((t) => [t])
          : Promise.reject(new Error("empty link"));
    job.then(
      (tracks) => !ctrl.signal.aborted && setState({ status: tracks.length ? "ready" : "failed", tracks }),
      () => !ctrl.signal.aborted && setState({ status: "failed", tracks: [] }),
    );
    return () => ctrl.abort();
  }, [video, list, wantList, attempt]);

  const { status, tracks } = state;
  return (
    <Group
      title={wantList ? "YouTube playlist" : "YouTube link"}
      about={status === "ready" ? (wantList ? songCount(tracks) : "Ready to play") : undefined}
      action={
        status === "ready" ? (
          <span className="flex flex-none flex-wrap justify-end gap-2">
            {wantList ? (
              <>
                <button type="button" onClick={() => playFrom(tracks, 0)} className="min-h-11 rounded-[4px] bg-ink px-4 pt-0.5 font-bold text-paper hover:bg-ink/85">
                  Play all
                </button>
                <button
                  type="button"
                  onClick={() => openDialog({ kind: "new-playlist", tracks, suggestedName: "From YouTube" })}
                  className="min-h-11 rounded-[4px] px-3 pt-0.5 font-bold hover:bg-ink/8"
                >
                  Save as playlist
                </button>
              </>
            ) : (
              list && (
                <button type="button" onClick={() => setWantList(true)} className="min-h-11 rounded-[4px] px-3 pt-0.5 font-bold hover:bg-ink/8">
                  Load whole playlist
                </button>
              )
            )}
          </span>
        ) : undefined
      }
    >
      {status === "loading" && <WaitingRows count={wantList ? 6 : 1} label="Opening the link" />}
      {status === "failed" && (
        <Trouble
          text={
            wantList
              ? "Couldn’t open this playlist. It may be private, or YouTube may not share it with other sites."
              : "This video can’t be played here. It may be private, removed, or its owner may only allow it on YouTube."
          }
          onRetry={() => setAttempt((n) => n + 1)}
        />
      )}
      <ol>
        {tracks.map((t, i) => (
          <TrackRow key={t.id} track={t} detailed onPlay={() => (wantList ? playFrom(tracks, i) : playNow(t))} />
        ))}
      </ol>
    </Group>
  );
}

function onOurTapes(query: string): Track[] {
  const words = plain(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  return EVERY_TRACK.filter((t) => {
    const text = plain(`${t.title} ${t.artist} ${t.film ?? ""} ${t.gujarati ?? ""}`);
    return words.every((w) => text.includes(w));
  });
}

export function SearchView({ query }: { query: string }) {
  const [only, setOnly] = useState<Source | null>(null);
  const link = useMemo(() => parseYouTubeLink(query), [query]);
  const ours = useMemo(() => onOurTapes(query), [query]);
  const [allOurs, setAllOurs] = useState(false);
  const [empty, setEmpty] = useState<Partial<Record<Source, boolean>>>({});
  const onEmpty = useCallback((key: Source, isEmpty: boolean) => setEmpty((e) => (e[key] === isEmpty ? e : { ...e, [key]: isEmpty })), []);
  const everyday = PROVIDERS.filter((p) => !p.onRequest);
  const nothing = !only && !link && !ours.length && everyday.every((p) => empty[p.key]);
  useEffect(() => setAllOurs(false), [query]);

  return (
    <article className="jcard">
      <div className="mx-auto w-full max-w-[820px] px-4 pt-6 md:px-2 md:pt-8">
        <h1 className="px-1 text-[30px] leading-tight font-extrabold tracking-[-0.02em]">{link ? "From your link" : query}</h1>
        <div className="mt-4 px-1 md:px-0">
          <SearchField />
        </div>
      </div>
      {!link && (
        <div className="mx-auto w-full max-w-[820px] px-4 pt-3 md:px-2">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pt-1 pb-2 no-scrollbar" role="group" aria-label="Choose where to search">
            {[null, ...PROVIDERS.map((p) => p.key)].map((key) => (
              <button
                key={key ?? "all"}
                type="button"
                aria-pressed={only === key}
                onClick={() => setOnly(key)}
                className={cn(
                  "min-h-10 flex-none rounded-full px-4 text-[15px] font-semibold",
                  only === key ? "bg-ink text-paper" : "bg-white text-ink ring-1 ring-ink/10 hover:bg-ink/5",
                )}
              >
                {key ? PROVIDERS.find((p) => p.key === key)?.name : "All sources"}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-[820px] px-4 md:px-2">
        {link ? (
          <LinkResult link={link} />
        ) : (
          <>
            {!only && ours.length > 0 && (
              <Group
                title="On the tapes"
                about={songCount(ours)}
                action={
                  ours.length > 3 && !allOurs ? (
                    <button type="button" onClick={() => setAllOurs(true)} className="min-h-11 flex-none rounded-[4px] px-3 pt-0.5 text-[15px] font-bold hover:bg-ink/8">
                      Show all {ours.length}
                    </button>
                  ) : undefined
                }
              >
                <ol>
                  {ours.slice(0, allOurs ? undefined : 3).map((t, i) => (
                    <TrackRow key={t.id} track={t} onPlay={() => playFrom(ours, i)} />
                  ))}
                </ol>
              </Group>
            )}
            {(only ? PROVIDERS.filter((p) => p.key === only) : everyday).map((p) => (
              <ProviderGroup key={p.key} provider={p} query={query} alone={only !== null} onShowAll={() => setOnly(p.key)} onEmpty={onEmpty} />
            ))}
            {nothing && <Trouble text={`Nothing found for “${query}”. Check the spelling, or try the film or the singer’s name.`} />}
          </>
        )}
      </div>
    </article>
  );
}
