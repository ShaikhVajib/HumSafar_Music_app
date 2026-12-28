import { ArrowsClockwiseIcon, CaretDownIcon, CaretUpIcon, PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ayahTrack,
  fetchPart,
  fetchRandomAyah,
  PARA_URDU_PLAYLIST,
  paraUrduTrack,
  SURAH_NAMES,
  type QuranAyah,
  type QuranPart,
} from "../lib/quran";
import { lookupVideo, searchYouTube } from "../lib/youtube-search";
import { armContinuation, playFrom, playNow, toggle, useCurrentTrack, usePlayer } from "../store/player";
import { toast } from "../store/ui";
import type { Track } from "../types";
import { cn } from "../utils/cn";
import { TrackRow, Trouble, WaitingRows } from "./TrackRow";

const ARABIC_FONT = '"Noto Naskh Arabic", "Amiri", "Scheherazade New", "Traditional Arabic", "Geeza Pro", serif';

function AyahLine({ ayah, onPlay, current }: { ayah: QuranAyah; onPlay: () => void; current: boolean }) {
  const isPlaying = usePlayer((s) => s.status === "playing");
  const showPause = current && isPlaying;
  return (
    <li className="border-t border-rule px-3 py-3 @min-[640px]:px-4">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onPlay}
          aria-label={`${showPause ? "Pause" : "Play"} ayah ${ayah.key}`}
          className="mt-1 grid size-10 flex-none place-items-center rounded-full bg-accent text-white shadow-[0_4px_12px_rgb(250_45_72/0.35)] hover:bg-accent-deep"
        >
          {showPause ? <PauseIcon size={16} weight="fill" /> : <PlayIcon size={16} weight="fill" />}
        </button>
        <div className="min-w-0 flex-1">
          <p
            dir="rtl"
            lang="ar"
            className="text-right text-[26px] leading-[1.85] text-ink"
            style={{ fontFamily: ARABIC_FONT }}
          >
            {ayah.ar}
          </p>
          <p className="mt-2.5 text-[16px] leading-snug text-ink-2">{ayah.en}</p>
          <p className="mt-1.5 text-[14px] font-semibold text-ink-2">
            {ayah.surahName} · {ayah.key}
          </p>
        </div>
      </div>
    </li>
  );
}

/**
 * A number filter that stays one scrollable row, with a down arrow that opens
 * every number as a vertical list (capped height, its own scroll).
 */
function NumberPicker({
  value,
  count,
  onChange,
  label,
  names,
  expandedItems,
  expandedClassName = "grid-cols-6 @min-[640px]:grid-cols-10",
}: {
  value: number;
  count: number;
  onChange: (n: number) => void;
  label: string;
  /** Optional name per number (Juz / surah names), shown in row and list */
  names?: string[];
  expandedItems?: { n: number; title?: string }[];
  expandedClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const rowRefs = useRef(new Map<number, HTMLButtonElement>());
  const listRefs = useRef(new Map<number, HTMLButtonElement>());
  const listBox = useRef<HTMLDivElement>(null);

  // keep the chosen number in view in the slim row
  useEffect(() => {
    if (open) return;
    rowRefs.current.get(value)?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [value, open]);

  // and centred in the opened list
  useEffect(() => {
    if (!open) return;
    const box = listBox.current;
    const el = listRefs.current.get(value);
    if (box && el) box.scrollTop = Math.max(0, el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2);
  }, [open, value]);

  const chipClass = (selected: boolean, named = false) =>
    cn(
      named ? "flex flex-col items-center justify-center" : "grid place-items-center",
      "text-[15px] font-bold transition-colors",
      selected ? "bg-ink text-paper shadow-[0_4px_12px_rgb(28_28_30/0.25)]" : "bg-ink/8 hover:bg-ink/14",
    );

  return (
    <div>
      <div className="flex items-center gap-2">
        {!open && (
          <div className="flex flex-1 gap-1.5 overflow-x-auto py-1" role="group" aria-label={label}>
            {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
              const name = names?.[n - 1];
              return (
                <button
                  key={n}
                  ref={(el) => {
                    if (el) rowRefs.current.set(n, el);
                    else rowRefs.current.delete(n);
                  }}
                  type="button"
                  onClick={() => onChange(n)}
                  aria-pressed={value === n}
                  aria-label={name ? `${label} ${n}: ${name}` : `${label} ${n}`}
                  title={name ? `${label} ${n}: ${name}` : undefined}
                  className={cn(
                    chipClass(value === n, Boolean(name)),
                    name ? "h-11 flex-none rounded-full px-3" : "size-11 flex-none rounded-full",
                  )}
                >
                  {name ? (
                    <>
                      <span className="leading-none">{n}</span>
                      <span
                        className={cn(
                          "mt-[3px] max-w-[100px] truncate text-[10px] leading-none font-semibold",
                          value === n ? "text-paper/70" : "text-ink-2",
                        )}
                      >
                        {name}
                      </span>
                    </>
                  ) : (
                    n
                  )}
                </button>
              );
            })}
          </div>
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? `Hide ${label} numbers` : `Show all ${label} numbers`}
          className={cn(
            "grid size-11 flex-none place-items-center rounded-full bg-ink/8 transition-colors hover:bg-ink/14",
            open && "ml-auto",
          )}
        >
          {open ? <CaretUpIcon size={18} weight="bold" /> : <CaretDownIcon size={18} weight="bold" />}
        </button>
      </div>
      {open && (
        <div
          ref={listBox}
          className={cn("relative mt-2 grid max-h-[36vh] gap-1.5 overflow-y-auto pr-1", expandedClassName)}
          role="group"
          aria-label={`All ${label} numbers`}
        >
          {(expandedItems ?? (Array.from({ length: count }, (_, i) => ({ n: i + 1, title: names?.[i] })) as { n: number; title?: string }[])).map(({ n, title }) => (
            <button
              key={n}
              ref={(el) => {
                if (el) listRefs.current.set(n, el);
                else listRefs.current.delete(n);
              }}
              type="button"
              onClick={() => {
                onChange(n);
                setOpen(false);
              }}
              aria-pressed={value === n}
              aria-label={title ? `${label} ${n}: ${title}` : `${label} ${n}`}
              className={cn(chipClass(value === n), title ? "min-h-12 rounded-[8px] px-1.5 py-1.5" : "min-h-11 rounded-[4px]")}
            >
              <span className="max-w-full min-w-0">
                <span className="block text-[15px] leading-tight font-bold">{n}</span>
                {title && (
                  <span
                    className={cn(
                      "block truncate text-[11px] leading-tight font-semibold",
                      value === n ? "text-paper/70" : "text-ink-2",
                    )}
                  >
                    {title}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type PartsView = "read" | "urdu" | "arabic";

/**
 * The Quran in 30 Juz, three ways: the current reading view, or YouTube
 * videos of the part with the Urdu translation, or only Arabic recitation.
 */
export function QuranParts({ juz }: { juz?: number }) {
  const [view, setView] = useState<PartsView>("read");
  return (
    <div>
      <div className="px-4 pt-4">
        <h2 className="text-[20px] font-bold">The Quran in 30 Juz</h2>
        <p className="mt-0.5 text-[15px] text-ink-2">
          Read a Juz with translation below, or listen on YouTube: with the Urdu translation, or the Arabic recitation
          only.
        </p>
        <div className="mt-3 flex rounded-full bg-ink/8 p-1" role="group" aria-label="Parts version">
          {([
            ["read", "Read"],
            ["urdu", "With Urdu"],
            ["arabic", "Only Arabic"],
          ] as [PartsView, string][]).map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cn(
                "min-h-11 flex-1 rounded-full px-2 text-[14px] leading-tight font-bold transition-colors",
                view === v ? "bg-ink text-paper shadow-[0_4px_12px_rgb(28_28_30/0.25)]" : "text-ink hover:bg-white/60",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {view === "read" && <QuranReader initialJuz={juz} />}
      {view !== "read" && <ParaYoutubeList mode={view} />}
    </div>
  );
}

/** The reading view: Arabic with the English translation, ayah by ayah */
function QuranReader({ initialJuz }: { initialJuz?: number }) {
  const [part, setPart] = useState<number | null>(initialJuz ?? null);
  const [data, setData] = useState<QuranPart | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  const [all, setAll] = useState(false);
  const current = useCurrentTrack();

  useEffect(() => {
    if (part === null) return;
    let alive = true;
    setStatus("loading");
    setData(null);
    setAll(false);
    fetchPart(part).then(
      (found) => {
        if (!alive) return;
        setData(found);
        setStatus("ready");
      },
      () => alive && setStatus("failed"),
    );
    return () => {
      alive = false;
    };
  }, [part]);

  const tracks = data ? data.ayahs.map(ayahTrack) : [];
  const playingKey = current?.source === "quran" ? current.sourceId : null;
  const shown = all ? data?.ayahs ?? [] : (data?.ayahs ?? []).slice(0, 20);
  const nextJuzRef = useRef<number | null>(null);

  /** Play all: this Juz, then the next ones keep coming (next verse, next surah, next Juz) */
  const playAllPart = () => {
    if (!tracks.length || !data) return;
    nextJuzRef.current = data.number < 30 ? data.number + 1 : null;
    playFrom(tracks, 0);
    armContinuation(async () => {
      const n = nextJuzRef.current;
      if (n === null) return null;
      const partData = await fetchPart(n).catch(() => null);
      if (!partData) {
        nextJuzRef.current = null;
        return null;
      }
      nextJuzRef.current = n < 30 ? n + 1 : null;
      return partData.ayahs.map(ayahTrack);
    });
  };

  return (
    <div>
      <div className="px-4 pt-3 pb-4">
        <NumberPicker
          value={part ?? 0}
          count={30}
          onChange={setPart}
          label="Juz"
          names={PARA_NAMES}
          expandedClassName="grid-cols-3 @min-[640px]:grid-cols-4"
        />
      </div>

      {status === "loading" && <WaitingRows count={6} label="Opening the Juz" />}
      {status === "failed" && (
        <Trouble text="Couldn’t open that Juz of the Quran. Check your connection, then try again." onRetry={() => setPart((p) => (p === null ? 1 : p))} />
      )}

      {status === "ready" && data && (
        <>
          <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="leading-tight">
              <h2 className="text-[20px] font-bold">Juz {data.number}</h2>
              <p className="text-[15px] text-ink-2">
                {data.ayahs.length} ayat · {data.ayahs[0]?.surahName}
                {data.ayahs.length > 1 && data.ayahs[data.ayahs.length - 1].surahName !== data.ayahs[0]?.surahName
                  ? ` to ${data.ayahs[data.ayahs.length - 1].surahName}`
                  : ""}
              </p>
            </div>
            <button
              type="button"
              disabled={!tracks.length}
              onClick={playAllPart}
              className="flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-[15px] font-bold text-white shadow-[0_6px_16px_rgb(250_45_72/0.35)] hover:bg-accent-deep disabled:opacity-40"
            >
              <PlayIcon size={15} weight="fill" />
              <span className="pt-0.5">Play all</span>
            </button>
          </div>
          <ol>
            {shown.map((ayah) => (
              <AyahLine
                key={ayah.key}
                ayah={ayah}
                current={playingKey === ayah.key}
                onPlay={() => playNow(ayahTrack(ayah))}
              />
            ))}
          </ol>
          {data.ayahs.length > 20 && (
            <div className="flex justify-center border-t border-rule px-3 py-4">
              <button
                type="button"
                onClick={() => setAll((v) => !v)}
                className="min-h-12 rounded-full bg-accent px-6 text-[16px] font-bold text-white shadow-[0_6px_18px_rgb(250_45_72/0.35)] hover:bg-accent-deep"
              >
                {all ? "Show fewer ayat" : `Show all ${data.ayahs.length} ayat`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** A few ayat picked at random, each one ready to play */
export function RandomAyats() {
  const [items, setItems] = useState<QuranAyah[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [turn, setTurn] = useState(0);
  const current = useCurrentTrack();

  useEffect(() => {
    let alive = true;
    setStatus("loading");
    (async () => {
      // One at a time: the service only answers a few calls a second
      const found: QuranAyah[] = [];
      for (let i = 0; i < 5; i++) {
        const ayah = await fetchRandomAyah().catch(() => null);
        if (!alive) return;
        if (ayah && !found.some((a) => a.key === ayah.key)) found.push(ayah);
      }
      if (!alive) return;
      if (!found.length) return setStatus("failed");
      setItems(found);
      setStatus("ready");
    })();
    return () => {
      alive = false;
    };
  }, [turn]);

  const again = useCallback(() => setTurn((n) => n + 1), []);
  const playingKey = current?.source === "quran" ? current.sourceId : null;
  const tracks = items.map(ayahTrack);
  const seenRef = useRef(new Set<string>());

  /** Play all: these verses, then fresh random verses keep coming */
  const playAllAyat = () => {
    if (!tracks.length) return;
    seenRef.current = new Set(tracks.map((t) => t.sourceId));
    playFrom(tracks, 0);
    armContinuation(async () => {
      const fresh: Track[] = [];
      for (let tries = 0; tries < 12 && fresh.length < 5; tries++) {
        const ayah = await fetchRandomAyah().catch(() => null);
        if (!ayah || seenRef.current.has(ayah.key)) continue;
        seenRef.current.add(ayah.key);
        fresh.push(ayahTrack(ayah));
      }
      return fresh.length ? fresh : null;
    });
  };

  return (
    <div>
      <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="leading-tight">
          <h2 className="text-[20px] font-bold">Aayaat</h2>
          <p className="text-[15px] text-ink-2">Five verses, with the translation and the recitation.</p>
        </div>
        <div className="flex flex-none flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={status !== "ready" || !tracks.length}
            onClick={playAllAyat}
            className="flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-[15px] font-bold text-white shadow-[0_6px_16px_rgb(250_45_72/0.35)] hover:bg-accent-deep disabled:opacity-40"
          >
            <PlayIcon size={15} weight="fill" />
            <span className="pt-0.5">Play all</span>
          </button>
          <button
            type="button"
            onClick={again}
            className="flex min-h-11 items-center gap-1.5 rounded-[4px] px-3 text-[15px] font-bold hover:bg-ink/8"
          >
            <ArrowsClockwiseIcon size={15} weight="bold" />
            <span className="pt-0.5">New ayat</span>
          </button>
        </div>
      </div>
      {status === "loading" && <WaitingRows count={4} label="Picking ayat" />}
      {status === "failed" && (
        <Trouble text="Couldn’t pick an ayah right now. Check your connection, then try again." onRetry={again} />
      )}
      {status === "ready" && (
        <ol>
          {items.map((ayah, i) => (
            <AyahLine
              key={ayah.key}
              ayah={ayah}
              current={playingKey === ayah.key}
              onPlay={() => (current?.id === tracks[i].id ? toggle() : playFrom(tracks, i))}
            />
          ))}
        </ol>
      )}
    </div>
  );
}

/** The 30 Juz by their opening-word names */
export const PARA_NAMES = [
  "Alif Lam Mim", "Sayaqul", "Tilkar Ruku", "Lan Tanzaal", "Wal Mohsanat",
  "La Yuhibbullah", "Wa Iza Samiu", "Wa Lau Annana", "Qalal Mala", "Wa Aalamu",
  "Yatazu", "Wa Mamin Daabbah", "Wa Ma Ubarriu", "Rubama", "Subhanalladhi",
  "Qalal Mala", "Iqtaraba", "Qad Aflaha", "Wa Qalallazina", "Amman Khalaqa",
  "Otlu Ma Oohiya", "Wa May Yaqnut", "Wa Mali", "Faman Azlam", "Ilaihi Yuraddu",
  "Haa Meem", "Qala Fama Khatbukum", "Qad Sami Allah", "Tabarakalladhi", "Amma Yatasa'alun",
];

type ParaMode = "urdu" | "arabic";

function paraQueries(para: number, mode: ParaMode): string[] {
  return mode === "urdu"
    ? [`quran para ${para} urdu translation full`, `para ${para} quran urdu tarjuma translation`]
    : [`quran para ${para} full arabic recitation`, `para ${para} quran tilawat arabic only`];
}

function surahQueries(n: number, mode: ParaMode): string[] {
  const name = SURAH_NAMES[n - 1];
  return mode === "urdu"
    ? [`surah ${name} urdu translation`, `surah ${name} with urdu tarjuma quran`]
    : [`surah ${name} full arabic recitation`, `${name} quran tilawat arabic`];
}

/** Long, matching videos first; for the Arabic version, translation videos are left out */
function rankYouTube(tracks: Track[], matches: (text: string) => boolean, mode: ParaMode): Track[] {
  const seen = new Set<string>();
  const uniq: Track[] = [];
  for (const t of tracks) {
    if (!seen.has(t.id)) {
      seen.add(t.id);
      uniq.push(t);
    }
  }
  const urduWord = /\burdu\b|tarjum|translation/i;
  const wrongLang = /\burdu\b|tarjum|translation|\benglish\b/i;
  const scored = uniq
    .filter((t) => mode !== "arabic" || !wrongLang.test(`${t.fullTitle ?? t.title} ${t.artist}`))
    .map((t, i) => {
      const text = `${t.fullTitle ?? t.title} ${t.artist}`;
      let score = -i * 0.1;
      if (matches(text)) score += 40;
      if (/\bquran\b|\bkoran\b|tilawat|recitation/i.test(text)) score += 15;
      if (mode === "urdu" && urduWord.test(text)) score += 35;
      if (mode === "arabic" && /arabic/i.test(text)) score += 15;
      const d = t.duration ?? 0;
      if (d >= 900) score += 18;
      else if (d >= 300) score += 8;
      else if (d > 0 && d < 120) score -= 12;
      return { t, score };
    })
    .sort((a, b) => b.score - a.score);
  return scored.map((s) => s.t).slice(0, 20);
}

function dedupe(tracks: Track[]): Track[] {
  const seen = new Set<string>();
  const out: Track[] = [];
  for (const t of tracks) {
    if (!seen.has(t.id)) {
      seen.add(t.id);
      out.push(t);
    }
  }
  return out;
}

/** One para as YouTube videos: the playlist version with Urdu translation, or Arabic recitation only */
async function loadParaTracks(
  para: number,
  mode: ParaMode,
  signal?: AbortSignal,
): Promise<{ tracks: Track[]; found: boolean }> {
  const results = await Promise.allSettled(paraQueries(para, mode).map((q) => searchYouTube(q, signal, true)));
  const foundTracks: Track[] = [];
  for (const r of results) if (r.status === "fulfilled") foundTracks.push(...r.value);
  const paraWord = new RegExp(`\\bpara\\s*${para}\\b|\\b${para}\\s*para\\b`, "i");
  const ranked = rankYouTube(foundTracks, (text) => paraWord.test(text), mode);
  if (mode === "urdu") {
    const extra = para === 1 ? await lookupVideo("iNcKAHvEtjw", signal).catch(() => null) : null;
    return { tracks: dedupe([paraUrduTrack(para), ...(extra ? [extra] : []), ...ranked]), found: foundTracks.length > 0 };
  }
  return { tracks: ranked, found: foundTracks.length > 0 };
}

function ParaYoutubeList({ mode }: { mode: ParaMode }) {
  const [para, setPara] = useState(1);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const current = useCurrentTrack();

  useEffect(() => {
    let alive = true;
    const ctrl = new AbortController();
    setStatus("loading");
    setTracks([]);
    (async () => {
      const { tracks: list, found } = await loadParaTracks(para, mode, ctrl.signal);
      if (!alive || ctrl.signal.aborted) return;
      if (mode === "arabic" && !found) return setStatus("failed");
      setTracks(list);
      setStatus("ready");
    })();
    return () => {
      alive = false;
      ctrl.abort();
    };
  }, [para, mode, attempt]);

  const nextParaRef = useRef<number | null>(null);

  /** Play all: this para's videos, then the next para's keep coming */
  const playAllPara = () => {
    if (!tracks.length) return;
    nextParaRef.current = para < 30 ? para + 1 : null;
    playFrom(tracks, 0);
    armContinuation(async () => {
      const n = nextParaRef.current;
      if (n === null) return null;
      const loaded = await loadParaTracks(n, mode).catch(() => null);
      if (!loaded || !loaded.tracks.length) {
        nextParaRef.current = null;
        return null;
      }
      nextParaRef.current = n < 30 ? n + 1 : null;
      return loaded.tracks;
    });
  };

  return (
    <div>
      <div className="px-4 pt-3 pb-4">
        <NumberPicker
          value={para}
          count={30}
          onChange={setPara}
          label="Para"
          names={PARA_NAMES}
          expandedClassName="grid-cols-3 @min-[640px]:grid-cols-4"
        />
        <p className="mt-2 text-[14.5px] font-semibold text-ink-2">
          Para {para} · {PARA_NAMES[para - 1]}
        </p>
      </div>

      {status === "loading" && <WaitingRows count={6} label={`Finding para ${para} videos`} />}
      {status === "failed" && (
        <Trouble
          text="Could not load the para videos from YouTube. Check your connection, then try again."
          onRetry={() => setAttempt((n) => n + 1)}
        />
      )}
      {status === "ready" && tracks.length === 0 && (
        <Trouble
          text={`No Arabic-only videos came back for para ${para}. Try the With Urdu version, or try again in a moment.`}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      )}

      {status === "ready" && tracks.length > 0 && (
        <>
          <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="leading-tight">
              <h2 className="text-[20px] font-bold">
                Para {para} · {mode === "urdu" ? "Urdu Translation" : "Only Arabic"}
              </h2>
              <p className="text-[15px] text-ink-2">{PARA_NAMES[para - 1]} · from YouTube</p>
            </div>
            <button
              type="button"
              onClick={playAllPara}
              className="flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-[15px] font-bold text-white shadow-[0_6px_16px_rgb(250_45_72/0.35)] hover:bg-accent-deep"
            >
              <PlayIcon size={15} weight="fill" />
              <span className="pt-0.5">Play all</span>
            </button>
          </div>
          <div className="px-4 @min-[640px]:px-6">
            <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_2px_14px_rgb(0_0_0/0.06)]">
              <ol>
                {tracks.map((t, i) => (
                  <TrackRow key={t.id} track={t} onPlay={() => (current?.id === t.id ? toggle() : playFrom(tracks, i))} />
                ))}
              </ol>
            </div>
          </div>
          <p className="px-5 pt-4 pb-7 text-[14.5px] text-ink-2 @min-[640px]:px-8">
            {mode === "urdu" ? (
              <>
                The first video is the full para with the Urdu translation.{" "}
                <a
                  href={PARA_URDU_PLAYLIST}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-accent underline underline-offset-2"
                >
                  Open the full playlist (Para 1 to 30) on YouTube
                </a>
              </>
            ) : (
              "These videos are the Arabic recitation only, without translation. Tap any video to play it in the player."
            )}
          </p>
        </>
      )}
    </div>
  );
}

/** All 114 surahs as YouTube videos, with Urdu translation or only Arabic, like the paras */
async function loadSurahTracks(
  surah: number,
  mode: ParaMode,
  signal?: AbortSignal,
): Promise<{ tracks: Track[]; found: boolean }> {
  const results = await Promise.allSettled(surahQueries(surah, mode).map((q) => searchYouTube(q, signal, true)));
  const foundTracks: Track[] = [];
  for (const r of results) if (r.status === "fulfilled") foundTracks.push(...r.value);
  const core = SURAH_NAMES[surah - 1].toLowerCase().replace(/[^a-z0-9]/g, "");
  const numWord = new RegExp(`\\b(?:surah|chapter)\\s*${surah}\\b|\\b${surah}\\b`, "i");
  const ranked = rankYouTube(
    foundTracks,
    (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "").includes(core) || numWord.test(text),
    mode,
  );
  return { tracks: ranked, found: foundTracks.length > 0 };
}

type SurahMode = ParaMode | "random";

export function SurahVideos({ initialSurah }: { initialSurah?: number }) {
  const [surah, setSurah] = useState(() =>
    initialSurah && initialSurah >= 1 && initialSurah <= 114 ? initialSurah : 1,
  );
  const [mode, setMode] = useState<SurahMode>("urdu");
  /** The main filter (Urdu Translation / Only Arabic) Random Surah follows */
  const [randomLang, setRandomLang] = useState<ParaMode>("urdu");
  const [find, setFind] = useState("");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const current = useCurrentTrack();
  const name = SURAH_NAMES[surah - 1];

  // Random mode: a shuffled order of all 114 surahs, walked once so nothing repeats
  const randomOrder = useRef<number[]>([]);
  const randomPos = useRef(0);
  const usedSurahs = useRef(new Set<number>());
  const usedVideos = useRef(new Set<string>());
  const [loadingMore, setLoadingMore] = useState(false);

  /** Next slice of the shuffled 1..114 order (reshuffles only when exhausted) */
  const nextRandomSurahs = (count: number): number[] => {
    if (randomPos.current >= randomOrder.current.length) {
      randomOrder.current = Array.from({ length: 114 }, (_, i) => i + 1)
        .map((n) => ({ n, r: Math.random() }))
        .sort((a, b) => a.r - b.r)
        .map((x) => x.n);
      randomPos.current = 0;
      usedSurahs.current.clear();
    }
    const slice = randomOrder.current.slice(randomPos.current, randomPos.current + count);
    randomPos.current += slice.length;
    return slice;
  };

  /** One mixed batch in ONE language: a different random surah each, never repeated */
  const loadRandomBatch = async (count: number, lang: ParaMode): Promise<Track[]> => {
    const picks: Track[] = [];
    // Keep taking fresh surahs until the batch is full. A few searches can
    // come back empty (the service rate-limits), so those surahs are skipped
    // rather than leaving the batch short or empty.
    for (let round = 0; round < 3 && picks.length < count; round++) {
      const queue = nextRandomSurahs(count);
      for (let i = 0; i < queue.length && picks.length < count; i += 3) {
        const group = queue.slice(i, i + 3);
        const loaded = await Promise.allSettled(
          group.map((n) => {
            usedSurahs.current.add(n);
            return loadSurahTracks(n, lang);
          }),
        );
        for (const r of loaded) {
          if (r.status !== "fulfilled" || picks.length >= count) continue;
          const t = r.value.tracks.find((x) => !usedVideos.current.has(x.id));
          if (t) {
            usedVideos.current.add(t.id);
            picks.push(t);
          }
        }
        // Pace the searches: each one fans out to the YouTube servers, and
        // firing them all at once gets rate-limited into empty results.
        if (i + 3 < queue.length) await new Promise((r) => setTimeout(r, 350));
      }
    }
    // shuffle the mixed batch so nothing is grouped by pick order
    return picks
      .map((t) => ({ t, r: Math.random() }))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.t);
  };

  useEffect(() => {
    let alive = true;
    const ctrl = new AbortController();
    setStatus("loading");
    setTracks([]);
    (async () => {
      if (mode === "random") {
        const list = await loadRandomBatch(12, randomLang).catch(() => []);
        if (!alive || ctrl.signal.aborted) return;
        if (!list.length) return setStatus("failed");
        setTracks(list);
        setStatus("ready");
        return;
      }
      const { tracks: list, found } = await loadSurahTracks(surah, mode, ctrl.signal);
      if (!alive || ctrl.signal.aborted) return;
      if (!list.length && !found) return setStatus("failed");
      setTracks(list);
      setStatus("ready");
    })();
    return () => {
      alive = false;
      ctrl.abort();
    };
  }, [surah, mode, randomLang, attempt, name]);

  const nextSurahRef = useRef<number | null>(null);

  /** Play all: this surah's videos, then the next surah's keep coming (random: more mixed surahs) */
  const playAllSurah = () => {
    if (!tracks.length) return;
    playFrom(tracks, 0);
    if (mode === "random") {
      const lang = randomLang;
      armContinuation(async () => {
        const batch = await loadRandomBatch(6, lang).catch(() => []);
        return batch.length ? batch : null;
      });
      return;
    }
    nextSurahRef.current = surah < 114 ? surah + 1 : null;
    armContinuation(async () => {
      const n = nextSurahRef.current;
      if (n === null) return null;
      const loaded = await loadSurahTracks(n, mode).catch(() => null);
      if (!loaded || !loaded.tracks.length) {
        nextSurahRef.current = null;
        return null;
      }
      nextSurahRef.current = n < 114 ? n + 1 : null;
      return loaded.tracks;
    });
  };

  /** Random mode: load the next mixed batch of surahs and append it */
  const showMoreRandom = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    const batch = await loadRandomBatch(12, randomLang).catch(() => []);
    if (batch.length) setTracks((old) => dedupe([...old, ...batch]));
    else toast("No surah videos came back — try again in a moment");
    setLoadingMore(false);
  };

  const needle = find.trim().toLowerCase();
  const shownSurahs = SURAH_NAMES.map((sname, i) => ({ n: i + 1, name: sname })).filter(
    ({ n, name: sname }) => !needle || sname.toLowerCase().includes(needle) || String(n).startsWith(needle),
  );

  /** The main filter Random follows (its tab stays highlighted while random is on) */
  const activeLang: ParaMode = mode === "random" ? randomLang : mode;

  return (
    <div>
      <div className="px-4 pt-3 pb-4">
        <div className="flex rounded-full bg-ink/8 p-1" role="group" aria-label="Surah version">
          {([
            ["urdu", "Urdu Translation"],
            ["arabic", "Only Arabic"],
          ] as [ParaMode, string][]).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setRandomLang(m);
                if (mode !== "random") setMode(m);
              }}
              aria-pressed={activeLang === m}
              className={cn(
                "min-h-11 flex-1 rounded-full px-3 text-[15px] font-bold transition-colors",
                activeLang === m ? "bg-ink text-paper shadow-[0_4px_12px_rgb(28_28_30/0.25)]" : "text-ink hover:bg-white/60",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setMode(mode === "random" ? randomLang : "random")}
          aria-pressed={mode === "random"}
          className={cn(
            "mt-2 min-h-11 w-full rounded-full px-3 text-[15px] font-bold transition-colors",
            mode === "random"
              ? "bg-ink text-paper shadow-[0_4px_12px_rgb(28_28_30/0.25)]"
              : "bg-ink/8 hover:bg-ink/14",
          )}
        >
          Random Surah
        </button>
        {mode !== "random" && (
          <>
        <input
          value={find}
          onChange={(e) => setFind(e.target.value)}
          placeholder="Find a surah by name or number…"
          aria-label="Find a surah"
          className="mt-3 h-11 w-full rounded-[12px] bg-ink/[0.07] px-4 text-[16px] outline-none placeholder:text-ink-2 focus-visible:bg-ink/10"
        />
        {shownSurahs.length === 0 && (
          <p className="mt-3 text-[14.5px] text-ink-2">No surah matches “{find}”.</p>
        )}
        <div className="mt-3">
          <NumberPicker
            value={surah}
            count={114}
            onChange={setSurah}
            label="Surah"
            names={SURAH_NAMES}
            expandedItems={shownSurahs.map(({ n, name: sname }) => ({ n, title: sname }))}
            expandedClassName="grid-cols-3 @min-[640px]:grid-cols-4"
          />
        </div>
        <p className="mt-2 text-[14.5px] font-semibold text-ink-2">
          Surah {surah} · {name}
        </p>
          </>
        )}
      </div>

      {status === "loading" && <WaitingRows count={6} label={mode === "random" ? "Mixing random surah videos" : `Finding ${name} videos`} />}
      {status === "failed" && (
        <Trouble
          text="Could not load the surah videos from YouTube. Check your connection, then try again."
          onRetry={() => setAttempt((n) => n + 1)}
        />
      )}
      {status === "ready" && tracks.length === 0 && (
        <Trouble
          text={
            mode === "random"
              ? "No random surah videos came back. Check your connection, then try again."
              : mode === "arabic"
                ? `No Arabic-only videos came back for ${name}. Try the With Urdu version, or try again in a moment.`
                : `No videos came back for ${name} with Urdu translation. Try again in a moment.`
          }
          onRetry={() => setAttempt((n) => n + 1)}
        />
      )}

      {status === "ready" && tracks.length > 0 && (
        <>
          <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="leading-tight">
              <h2 className="text-[20px] font-bold">
                {mode === "random" ? "Random Surahs · Mixed" : `Surah ${surah} · ${name}`}
              </h2>
              <p className="text-[15px] text-ink-2">
                {mode === "random"
                  ? `${randomLang === "urdu" ? "Urdu Translation" : "Only Arabic"} · all 114 surahs mixed · no repeats`
                  : `${mode === "urdu" ? "Urdu Translation" : "Only Arabic"} · from YouTube`}
              </p>
            </div>
            <button
              type="button"
              onClick={playAllSurah}
              className="flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-[15px] font-bold text-white shadow-[0_6px_16px_rgb(250_45_72/0.35)] hover:bg-accent-deep"
            >
              <PlayIcon size={15} weight="fill" />
              <span className="pt-0.5">Play all</span>
            </button>
          </div>
          <div className="px-4 @min-[640px]:px-6">
            <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_2px_14px_rgb(0_0_0/0.06)]">
              <ol>
                {tracks.map((t, i) => (
                  <TrackRow key={t.id} track={t} onPlay={() => (current?.id === t.id ? toggle() : playFrom(tracks, i))} />
                ))}
              </ol>
            </div>
          </div>
          <p
            className={cn(
              "px-5 pt-4 text-[14.5px] text-ink-2 @min-[640px]:px-8",
              mode === "random" ? "pb-0" : "pb-7",
            )}
          >
            {mode === "random"
              ? randomLang === "urdu"
                ? "Random surah videos with the Urdu translation, mixed from different surahs of the whole Quran — no surah repeats. Tap any video to play it in the player."
                : "Random surah videos in Arabic recitation only, without translation, mixed from different surahs of the whole Quran — no surah repeats. Tap any video to play it in the player."
              : mode === "urdu"
                ? "These videos carry the Urdu translation with the recitation. Tap any video to play it in the player."
                : "These videos are the Arabic recitation only, without translation. Tap any video to play it in the player."}
          </p>
          {mode === "random" && (
            <div className="flex justify-center px-4 pt-4 pb-7">
              <button
                type="button"
                onClick={showMoreRandom}
                disabled={loadingMore}
                className="min-h-12 rounded-full bg-ink px-6 text-[15px] font-bold text-paper disabled:opacity-50"
              >
                {loadingMore ? "Loading more…" : "Show more random surahs"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
