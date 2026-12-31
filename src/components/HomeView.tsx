import {
  CarIcon,
  CloudRainIcon,
  CoffeeIcon,
  FireIcon,
  FeatherIcon,
  FlowerIcon,
  HeadphonesIcon,
  HeartIcon,
  MoonIcon,
  LeafIcon,
  MusicNotesIcon,
  PauseIcon,
  PlayIcon,
  PushPinIcon,
  RadioIcon,
  SparkleIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CATEGORIES } from "../data/categories";
import { RECITERS, type Reciter } from "../data/reciters";
import { SURAH_NAMES } from "../lib/quran";
import { allHitsPeople, customHitId, type HitsPerson } from "../data/hitsby";
import { NameSuggest } from "./NameSuggest";
import { ALL_TAPES, type Tape } from "../data/tapes";
import { clock, shuffled } from "../lib/format";
import { buildUpNextMix } from "../lib/suggest";
import { href } from "../lib/route";
import { liveSide } from "../lib/sources";
import type { Track } from "../types";
import { cn } from "../utils/cn";
import { useLibrary } from "../store/library";
import { playFrom, toggle, usePlayer, useProgress } from "../store/player";
import { addCustomHit, removeCustomHit, toggleHiddenHit, togglePinStation, usePrefs } from "../store/prefs";
import { Artwork } from "./Artwork";
import { PARA_NAMES } from "./QuranView";
import { CATEGORY_ICON } from "./CategoriesView";
import { Equalizer } from "./TrackRow";

/** The picture on each station & playlist tile */
const TAPE_ICON: Record<string, Icon> = {
  charts: FireIcon,
  drive: CarIcon,
  love: HeartIcon,
  rain: CloudRainIcon,
  dance: SparkleIcon,
  broken: HeartIcon,
  nineties: MusicNotesIcon,
  evergreen: FlowerIcon,
  volume: FireIcon,
  twoam: MoonIcon,
  radio: RadioIcon,
  free: SparkleIcon,
  bgm: HeadphonesIcon,
  lofi: CoffeeIcon,
  calm: LeafIcon,
  "ghazal-night": MoonIcon,
  shayari: FeatherIcon,
};

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-7 first:mt-0">
      <div className="mb-3 flex items-end justify-between gap-3 px-5 md:px-6">
        <h2 className="text-[21px] leading-tight font-bold tracking-[-0.01em]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function SeeAll({ to }: { to: string }) {
  return (
    <a href={to} className="flex-none text-[15px] font-semibold text-accent">
      See All
    </a>
  );
}

function TapeTile({ tape, pinned }: { tape: Tape; pinned?: boolean }) {
  const Glyph = TAPE_ICON[tape.id] ?? MusicNotesIcon;
  const light = tape.fg === "#16181a";
  return (
    <div className="group relative w-[150px] flex-none snap-start sm:w-[168px]">
      <a href={href.tape(tape.id)} className="block">
      <span
        className={cn(
          "relative grid aspect-square w-full place-items-center overflow-hidden rounded-[18px] shadow-[0_10px_26px_rgb(0_0_0/0.16)] transition-transform duration-200 group-hover:scale-[1.02]",
          light ? "text-ink" : "text-white",
        )}
        style={{ background: `linear-gradient(150deg, ${tape.bg} 0%, ${tape.deep} 100%)` }}
      >
        <Glyph size={52} weight="fill" className="opacity-95" />
        <Glyph size={110} weight="fill" className="absolute -right-5 -bottom-5 opacity-15" />
      </span>
      <span className="mt-2 block truncate text-[15.5px] leading-tight font-semibold">{tape.name}</span>
        <span className="mt-0.5 line-clamp-2 min-h-[36px] text-[13px] leading-[1.35] text-ink-2">{tape.blurb}</span>
      </a>
      <button
        type="button"
        aria-pressed={pinned}
        aria-label={pinned ? `Unpin ${tape.name}` : `Pin ${tape.name} to the front`}
        onClick={() => togglePinStation(tape.id)}
        className={cn(
          "absolute top-2.5 right-2.5 z-10 grid size-8 place-items-center rounded-full transition-all active:scale-90",
          pinned ? "bg-white text-accent shadow-[0_4px_12px_rgb(0_0_0/0.25)]" : "bg-black/30 text-white backdrop-blur-sm hover:bg-black/45",
        )}
      >
        <PushPinIcon size={15} weight={pinned ? "fill" : "regular"} />
      </button>
    </div>
  );
}


/** One circular face in the Hits By row: tap to open that person's hit songs */
export function HitsFace({ person }: { person: HitsPerson }) {
  return (
    <a href={href.hitsBy(person.id)} aria-label={`Hits by ${person.name}`} className="group w-[104px] flex-none snap-start text-center">
      <span className="relative mx-auto block size-[84px] overflow-hidden rounded-full shadow-[0_10px_24px_rgb(0_0_0/0.18)] ring-1 ring-black/[0.06]">
        {person.face ? (
          <img src={person.face} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <span
            className="grid size-full place-items-center transition-transform duration-300 group-hover:scale-105"
            style={{ background: `linear-gradient(145deg, ${person.color.bg}, ${person.color.deep})`, color: person.color.fg }}
            aria-hidden="true"
          >
            <span className="text-[26px] font-black">
              {person.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
            </span>
          </span>
        )}
      </span>
      <span className="mt-2 line-clamp-2 block min-h-[34px] text-[14px] leading-tight font-semibold">{person.name}</span>
      <span className="mt-0.5 block text-[12px] leading-tight text-ink-2">{person.kind === "actor" ? "Film hits" : "Own voice"}</span>
    </a>
  );
}

/** One Juz card (only-Islamic Home): tap opens that Juz in the Read view */
function JuzCard({ n }: { n: number }) {
  const Glyph = CATEGORY_ICON.islamic ?? MusicNotesIcon;
  return (
    <a
      href={href.category("islamic", "parts", n)}
      aria-label={`Juz ${n}: ${PARA_NAMES[n - 1]}`}
      className="group w-[152px] flex-none snap-start sm:w-[168px]"
    >
      <span className="relative block aspect-square w-full overflow-hidden rounded-[18px] bg-[#12664f] text-white shadow-[0_12px_28px_rgb(10_61_47/0.35)]">
        <Glyph
          size={120}
          weight="fill"
          aria-hidden="true"
          className="absolute -right-4 -bottom-4 opacity-[0.16] transition-transform duration-300 group-hover:scale-110"
        />
        <span className="absolute top-3 left-3.5 text-[12px] font-bold tracking-[0.16em] uppercase opacity-75">
          Juz
        </span>
        <span className="absolute inset-0 grid place-items-center text-[58px] leading-none font-black">
          {n}
        </span>
      </span>
      <span className="mt-2 block truncate text-[15.5px] leading-tight font-semibold">Juz {n}</span>
      <span className="block truncate text-[13px] text-ink-2">{PARA_NAMES[n - 1]}</span>
    </a>
  );
}

/** One surah disc (only-Islamic Home): tap opens that surah's videos */
function SurahCard({ n }: { n: number }) {
  const name = SURAH_NAMES[n - 1];
  return (
    <a
      href={href.category("islamic", "surah", n)}
      aria-label={`Surah ${n}: ${name}`}
      className="group w-[104px] flex-none snap-start text-center"
    >
      <span className="relative mx-auto grid size-[84px] place-items-center overflow-hidden rounded-full bg-[#12664f] text-white shadow-[0_10px_24px_rgb(10_61_47/0.35)] ring-1 ring-black/[0.06] transition-transform duration-300 group-hover:scale-105">
        <span className="text-[26px] leading-none font-black">{n}</span>
      </span>
      <span className="mt-2 line-clamp-2 block min-h-[34px] text-[14px] leading-tight font-semibold">{name}</span>
      <span className="mt-0.5 block text-[12px] leading-tight text-ink-2">Surah {n}</span>
    </a>
  );
}

/** One reciter face (Hits By row in only-Islamic mode): tap searches their recitation */
export function ReciterFace({ reciter }: { reciter: Reciter }) {
  const words = reciter.name.split(/\s+/).filter(Boolean);
  const initials = `${words[0]?.[0] ?? ""}${words.length > 1 ? (words[words.length - 1][0] ?? "") : ""}`.toUpperCase();
  return (
    <a
      href={href.search(`${reciter.name} Quran recitation`)}
      aria-label={`Search recitation by ${reciter.name}`}
      className="group w-[104px] flex-none snap-start text-center"
    >
      <span
        className="relative mx-auto grid size-[84px] place-items-center overflow-hidden rounded-full text-white shadow-[0_10px_24px_rgb(28_28_30/0.22)] ring-1 ring-black/[0.06] transition-transform duration-300 group-hover:scale-105"
        style={{ background: reciter.color }}
      >
        <span className="font-syne text-[26px] leading-none font-black">{initials}</span>
      </span>
      <span className="mt-2 line-clamp-2 block min-h-[34px] text-[14px] leading-tight font-semibold">
        {reciter.name}
      </span>
      <span className="mt-0.5 block text-[12px] leading-tight text-ink-2">Quran recitation</span>
    </a>
  );
}

/** A horizontal row whose first card lines up exactly with the section title */
function RowTrack({ children }: { children: ReactNode }) {
  return (
    <div className="no-scrollbar overflow-x-auto">
      <div className="flex w-max gap-4 pl-5 pr-12 py-1 md:pl-6 md:pr-14">{children}</div>
    </div>
  );
}

/** Greeting header with the day's greeting */
function GreetingHeader() {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="relative z-20 flex items-center gap-3 px-5 md:px-6">
      <span className="grid size-12 flex-none place-items-center rounded-full bg-gradient-to-br from-accent to-[#ff9500] text-white shadow-[0_8px_20px_rgb(250_45_72/0.35)]" aria-hidden="true">
        <MusicNotesIcon size={22} weight="fill" />
      </span>
      <span className="min-w-0 flex-1">
        <h1 className="sr-only">Listen Now</h1>
        <span className="block truncate text-[20px] leading-tight font-extrabold tracking-[-0.01em]">{greeting}</span>
        <span className="mt-0.5 block truncate text-[13.5px] text-ink-2">
          {date} · Here&apos;s what&apos;s playing for you
        </span>
      </span>
    </div>
  );
}

/** Small wide card used in Recently Played */
function RecentCard({ track, list, index }: { track: Track; list: Track[]; index: number }) {
  const isCurrent = usePlayer((s) => s.queue[s.index]?.track.id === track.id);
  const running = usePlayer((s) => s.queue[s.index]?.track.id === track.id && s.status === "playing");
  return (
    <button
      type="button"
      onClick={() => playFrom(list, index)}
      aria-label={`Play ${track.title} by ${track.artist}`}
      aria-current={isCurrent || undefined}
      className={cn(
        "group flex w-[246px] flex-none snap-start items-stretch overflow-hidden rounded-[16px] text-left shadow-[0_8px_22px_rgb(28_28_30/0.09)] ring-1 transition-transform duration-200 hover:-translate-y-0.5 sm:w-[262px]",
        isCurrent ? "bg-accent/[0.08] ring-accent/50" : "bg-white ring-black/[0.04]",
      )}
    >
      <span className="relative w-[84px] flex-none overflow-hidden" aria-hidden="true">
        <Artwork track={track} size={200} fill className="rounded-none" />
        {isCurrent && (
          <span className="absolute inset-0 grid place-items-center bg-black/35">
            <Equalizer playing={running} />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center px-3.5 py-3">
        <span className="text-[10.5px] font-bold tracking-[0.07em] text-accent uppercase">{isCurrent ? (running ? "Now playing" : "Paused") : "Recently played"}</span>
        <span className={cn("mt-0.5 block truncate text-[15px] leading-tight font-bold", isCurrent && "text-accent")}>{track.title}</span>
        <span className="block truncate text-[13px] text-ink-2">{track.artist}</span>
      </span>
    </button>
  );
}
/** Square trending card with a round play button over the artwork */
function TrendingCard({
  track,
  list,
  index,
  noLink = false,
}: {
  track: Track;
  list: Track[];
  index: number;
  /** Suggestion cards do not open the charts tape when their artwork is tapped */
  noLink?: boolean;
}) {
  const currentId = usePlayer((s) => s.queue[s.index]?.track.id);
  const status = usePlayer((s) => s.status);
  const isCurrent = track.id === currentId;
  const running = isCurrent && status === "playing";
  return (
    <div className="group w-[152px] flex-none snap-start sm:w-[168px]">
      <span className="relative block aspect-square w-full overflow-hidden rounded-[18px] shadow-[0_12px_28px_rgb(0_0_0/0.18)]">
        <Artwork track={track} size={300} fill className="rounded-none transition-transform duration-300 group-hover:scale-105" />
        {!noLink && <a href={href.tape("charts")} aria-label={`Open Today's Charts`} className="absolute inset-0" />}
        <button
          type="button"
          aria-label={isCurrent ? (running ? `Pause ${track.title}` : `Play ${track.title}`) : `Play ${track.title} by ${track.artist}`}
          onClick={() => (isCurrent ? toggle() : playFrom(list, index))}
          className="absolute top-1/2 left-1/2 z-10 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/92 text-ink shadow-[0_8px_22px_rgb(0_0_0/0.35)] backdrop-blur-sm transition-transform active:scale-90"
        >
          {running ? <PauseIcon size={19} weight="fill" /> : <PlayIcon size={19} weight="fill" className="translate-x-[1px]" />}
        </button>
      </span>
      <span className="mt-2 block truncate text-[15.5px] leading-tight font-semibold">{track.title}</span>
      <span className="block truncate text-[13px] text-ink-2">{track.artist}</span>
    </div>
  );
}

/** One row of Songs of the Week; the playing row carries the live timeline */
function WeekRow({ track, list, index }: { track: Track; list: Track[]; index: number }) {
  const currentId = usePlayer((s) => s.queue[s.index]?.track.id);
  const status = usePlayer((s) => s.status);
  const { position, duration } = useProgress();
  const isCurrent = track.id === currentId;
  const running = isCurrent && status === "playing";
  const share = duration ? Math.min(1, position / duration) : 0;
  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        aria-label={isCurrent ? `${track.title} by ${track.artist}, currently playing` : `Play ${track.title} by ${track.artist}`}
        onClick={() => (isCurrent ? toggle() : playFrom(list, index))}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            isCurrent ? toggle() : playFrom(list, index);
          }
        }}
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left active:bg-ink/[0.04]"
      >
        <span className="relative size-11 flex-none overflow-hidden rounded-[10px] shadow-[0_4px_12px_rgb(0_0_0/0.14)]" aria-hidden="true">
          <Artwork track={track} size={120} fill className="rounded-none" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate text-[15px] leading-tight font-semibold", isCurrent && "text-accent")}>{track.title}</span>
          <span className="block truncate text-[13px] text-ink-2">{track.artist}</span>
          {isCurrent && (
            <span className="mt-1.5 flex items-center gap-2" aria-hidden="true">
              <span className="text-[11.5px] font-semibold text-accent tabular-nums">{clock(position)}</span>
              <span className="h-[3px] min-w-0 flex-1 overflow-hidden rounded-full bg-ink/10">
                <span className="block h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${share * 100}%` }} />
              </span>
              <span className="text-[11.5px] text-ink-2 tabular-nums">{clock(duration)}</span>
            </span>
          )}
        </span>
        {isCurrent ? (
          <button
            type="button"
            aria-label={running ? "Pause" : "Play"}
            onClick={(e) => {
              e.stopPropagation();
              toggle();
            }}
            className="grid size-10 flex-none place-items-center rounded-full bg-accent text-white shadow-[0_6px_16px_rgb(250_45_72/0.4)] active:scale-90"
          >
            {running ? <PauseIcon size={16} weight="fill" /> : <PlayIcon size={16} weight="fill" className="translate-x-[1px]" />}
          </button>
        ) : (
          <span className="flex-none text-[13px] text-ink-2 tabular-nums">{track.duration ? clock(track.duration) : ""}</span>
        )}
      </div>
    </li>
  );
}

export function HomeView() {
  const recent = useLibrary((s) => s.recent);
  const liked = useLibrary((s) => s.liked);
  const hidden = usePrefs((s) => s.hidden);
  const pinnedStations = usePrefs((s) => s.pinnedStations);
  const hiddenHits = usePrefs((s) => s.hiddenHits);
  const customHits = usePrefs((s) => s.customHits);
  const [editingHits, setEditingHits] = useState(false);
  const [newHitName, setNewHitName] = useState("");
  const visibleHits = allHitsPeople(customHits, hiddenHits);
  const editableHits = allHitsPeople(customHits, []);
  /** Only Islamic left switched on: Home turns Quran-first (see sections below) */
  const onlyIslamic =
    CATEGORIES.filter((c) => !hidden.includes(c.id)).length === 1 && !hidden.includes("islamic");

  // Trending now: a fresh shuffled pick of 8 from India's live chart (25 songs),
  // so Home shows different trending songs on every visit instead of a frozen top 8
  const [trending, setTrending] = useState<Track[]>([]);
  const [chartDone, setChartDone] = useState(false);
  useEffect(() => {
    if (onlyIslamic) {
      setChartDone(true);
      return;
    }
    let alive = true;
    liveSide("charts", "A")
      .then((t) => {
        if (alive) {
          setTrending(shuffled(t).slice(0, 8));
          setChartDone(true);
        }
      })
      .catch(() => {
        if (alive) setChartDone(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Up next for you: a live mix from this listener's own recent plays and likes
  // (their top artists), rebuilt every time Home opens. Hidden with no history.
  const [upNext, setUpNext] = useState<Track[]>([]);
  const [upNextDone, setUpNextDone] = useState(false);
  const hasHistory = recent.length > 0 || liked.length > 0;
  useEffect(() => {
    if (onlyIslamic || (!recent.length && !liked.length)) {
      setUpNextDone(true);
      return;
    }
    let alive = true;
    buildUpNextMix(recent, liked)
      .then((t) => {
        if (alive) {
          setUpNext(t);
          setUpNextDone(true);
        }
      })
      .catch(() => {
        if (alive) setUpNextDone(true);
      });
    return () => {
      alive = false;
    };
    // mount-time snapshot of the listening history is enough
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Made for You: a fresh pick of four categories the user has not hidden
  const madeForYou = useMemo(
    () => shuffled(CATEGORIES.filter((c) => !hidden.includes(c.id))).slice(0, 4),
    [hidden],
  );

  // Songs of the Week: freshest plays first, then liked songs, topped up with the chart
  const weekList: Track[] = [];
  const seen = new Set<string>();
  for (const t of [...recent.slice(0, 3), ...liked, ...trending]) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    weekList.push(t);
    if (weekList.length >= 5) break;
  }

  const recentList = recent.slice(0, 8);

  return (
    <div className="mx-auto w-full max-w-[1100px] pt-5 pb-2 md:pt-8">
      <GreetingHeader />

      {recentList.length > 0 && (
        <div className="mt-7">
          <Section title="Recently played" action={<SeeAll to={href.recent} />}>
            <RowTrack>
              {recentList.map((t, i) => (
                <RecentCard key={t.id} track={t} list={recentList} index={i} />
              ))}
            </RowTrack>
          </Section>
        </div>
      )}

      {onlyIslamic && (
        <div className="mt-7">
          <Section title="Juz">
            <RowTrack>
              {PARA_NAMES.map((_, i) => (
                <JuzCard key={i + 1} n={i + 1} />
              ))}
            </RowTrack>
          </Section>
        </div>
      )}

      {!onlyIslamic && (trending.length > 0 || !chartDone) && (
        <div className="mt-7">
          <Section title="Trending now" action={<SeeAll to={href.tape("charts")} />}>
            <RowTrack>
              {trending.length > 0
                ? trending.map((t, i) => <TrendingCard key={t.id} track={t} list={trending} index={i} />)
                : [0, 1, 2, 3].map((i) => (
                    <span key={i} className="w-[152px] flex-none sm:w-[168px]" aria-hidden="true">
                      <span className="block aspect-square w-full animate-pulse rounded-[18px] bg-ink/[0.08]" />
                      <span className="mt-2 block h-4 w-3/4 animate-pulse rounded bg-ink/[0.08]" />
                      <span className="mt-1.5 block h-3.5 w-1/2 animate-pulse rounded bg-ink/[0.08]" />
                    </span>
                  ))}
            </RowTrack>
          </Section>
        </div>
      )}

      {!onlyIslamic && (upNext.length > 0 || (hasHistory && !upNextDone)) && (
        <div className="mt-7">
          <Section title="Up next for you">
            <RowTrack>
              {upNext.length > 0
                ? upNext.map((t, i) => <TrendingCard key={t.id} track={t} list={upNext} index={i} noLink />)
                : [0, 1, 2, 3].map((i) => (
                    <span key={i} className="w-[152px] flex-none sm:w-[168px]" aria-hidden="true">
                      <span className="block aspect-square w-full animate-pulse rounded-[18px] bg-ink/[0.08]" />
                      <span className="mt-2 block h-4 w-3/4 animate-pulse rounded bg-ink/[0.08]" />
                      <span className="mt-1.5 block h-3.5 w-1/2 animate-pulse rounded bg-ink/[0.08]" />
                    </span>
                  ))}
            </RowTrack>
          </Section>
        </div>
      )}

      {madeForYou.length > 0 && (
        <Section title="Made for You" action={<SeeAll to={href.categories} />}>
          <ul className="grid grid-cols-2 gap-3 px-5 md:grid-cols-4 md:px-6">
            {madeForYou.map((c) => {
              const Glyph = CATEGORY_ICON[c.id] ?? MusicNotesIcon;
              const onDark = c.color.fg.toLowerCase().startsWith("#fff");
              return (
                <li key={c.id} className="h-full">
                  <a
                    href={href.category(c.id)}
                    className="group relative flex h-full min-h-[148px] flex-col overflow-hidden rounded-[20px] p-4 shadow-[0_14px_32px_rgb(28_28_30/0.16)] transition-transform duration-200 hover:-translate-y-1"
                    style={{ background: c.color.bg, color: c.color.fg }}
                  >
                    <Glyph
                      size={92}
                      weight="fill"
                      aria-hidden="true"
                      className="absolute -right-4 -bottom-4 opacity-[0.16] transition-transform duration-300 group-hover:scale-110"
                    />
                    <span
                      className="grid size-10 place-items-center rounded-[12px]"
                      style={{ background: onDark ? "rgb(255 255 255 / 0.24)" : "rgb(22 24 26 / 0.12)" }}
                    >
                      <Glyph size={20} weight="fill" />
                    </span>
                    <span className="relative mt-3 block text-[16.5px] leading-[1.15] font-extrabold tracking-[-0.01em]">{c.name}</span>
                    <span className="relative mt-1 line-clamp-2 block text-[13px] leading-snug opacity-80">{c.blurb}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {onlyIslamic && (
        <div className="mt-7">
          <Section title="Surahs">
            <RowTrack>
              {SURAH_NAMES.map((_, i) => (
                <SurahCard key={i + 1} n={i + 1} />
              ))}
            </RowTrack>
          </Section>
        </div>
      )}

      {!onlyIslamic && weekList.length > 0 && (
        <div className="mt-7">
          <Section title="Songs of the week">
            <ul className="mx-5 divide-y divide-ink/[0.06] overflow-hidden rounded-[20px] bg-white shadow-[0_10px_28px_rgb(28_28_30/0.07)] ring-1 ring-black/[0.04] md:mx-6">
              {weekList.map((t, i) => (
                <WeekRow key={t.id} track={t} list={weekList} index={i} />
              ))}
            </ul>
          </Section>
        </div>
      )}

      <div className="mt-7">
        <Section
          title={onlyIslamic ? "Islamic Reciters" : "Hits By"}
          action={
            !onlyIslamic ? (
              <button
                type="button"
                onClick={() => setEditingHits((v) => !v)}
                aria-expanded={editingHits}
                className="min-h-9 flex-none rounded-full bg-white px-3.5 pt-0.5 text-[13.5px] font-bold text-ink shadow-[0_2px_8px_rgb(28_28_30/0.08)] ring-1 ring-ink/10 transition-transform active:scale-95"
              >
                {editingHits ? "Done" : "Edit"}
              </button>
            ) : undefined
          }
        >
          <RowTrack>
            {onlyIslamic
              ? RECITERS.map((r) => <ReciterFace key={r.name} reciter={r} />)
              : visibleHits.map((p) => <HitsFace key={p.id} person={p} />)}
          </RowTrack>
          {editingHits && !onlyIslamic && (
            <div className="mx-5 mt-3 rounded-[20px] bg-white p-4 shadow-[0_10px_28px_rgb(28_28_30/0.07)] ring-1 ring-black/[0.04] md:mx-6">
              <p className="text-[14px] leading-snug text-ink-2">
                Choose who appears in Hits By. Hide anyone you do not want, or add your own singer or actor.
              </p>
              <form
                className="mt-3 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newHitName.trim()) return;
                  addCustomHit(newHitName);
                  setNewHitName("");
                }}
              >
                <input
                  value={newHitName}
                  onChange={(e) => setNewHitName(e.target.value)}
                  placeholder="Add a name — e.g. Amitabh Bachchan"
                  aria-label="Name to add to Hits By"
                  className="min-h-11 min-w-0 flex-1 rounded-full bg-ink/[0.05] px-4 text-[15px] ring-1 ring-ink/10 outline-none focus:ring-accent"
                />
                <button
                  type="submit"
                  disabled={newHitName.trim().length < 2}
                  className="min-h-11 flex-none rounded-full bg-accent px-4 text-[14.5px] font-bold text-white transition-all hover:bg-accent-deep active:scale-[0.97] disabled:opacity-45"
                >
                  Add
                </button>
              </form>
              <NameSuggest query={newHitName} exclude={editableHits.map((p) => p.name)} onPick={setNewHitName} />
              <ul className="mt-2 divide-y divide-ink/[0.06]">
                {editableHits.map((person) => {
                  const isHidden = hiddenHits.includes(person.id);
                  const isCustom = customHits.some((n) => customHitId(n) === person.id);
                  return (
                    <li key={person.id} className="flex items-center gap-3 py-2.5">
                      {person.face ? (
                        <img src={person.face} alt="" className="size-10 flex-none rounded-full object-cover ring-1 ring-black/[0.06]" />
                      ) : (
                        <span
                          className="grid size-10 flex-none place-items-center rounded-full text-[13px] font-black"
                          style={{ background: `linear-gradient(145deg, ${person.color.bg}, ${person.color.deep})`, color: person.color.fg }}
                          aria-hidden="true"
                        >
                          {person.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className={`block truncate text-[15px] font-bold ${isHidden ? "text-ink-2 line-through" : ""}`}>{person.name}</span>
                        <span className="block text-[12px] text-ink-2">
                          {isCustom ? "Added by you" : person.kind === "actor" ? "Film hits" : "Own voice"}
                          {isHidden ? " · hidden" : ""}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleHiddenHit(person.id)}
                        aria-pressed={!isHidden}
                        className="min-h-9 flex-none rounded-full bg-ink/[0.05] px-3 text-[13px] font-bold ring-1 ring-ink/10 transition-transform active:scale-95"
                      >
                        {isHidden ? "Show" : "Hide"}
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => removeCustomHit(person.name)}
                          className="min-h-9 flex-none rounded-full bg-red-50 px-3 text-[13px] font-bold text-red-600 ring-1 ring-red-200 transition-transform active:scale-95"
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Section>
      </div>

      <div className="mt-7">
        <Section title="Stations & Playlists">
          <RowTrack>
            {[
              ...pinnedStations.map((id) => ALL_TAPES.find((t) => t.id === id)).filter((t): t is Tape => Boolean(t)),
              ...ALL_TAPES.filter((t) => !pinnedStations.includes(t.id)),
            ].map((t) => (
              <TapeTile key={t.id} tape={t} pinned={pinnedStations.includes(t.id)} />
            ))}
          </RowTrack>
        </Section>
      </div>

      <div className="pb-6" aria-hidden="true" />
    </div>
  );
}
