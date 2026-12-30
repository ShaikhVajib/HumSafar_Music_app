import {
  CaretRightIcon,
  MagnifyingGlassIcon,
  MusicNotesIcon,
  XIcon,
} from "@phosphor-icons/react";
import { Fragment, useState } from "react";
import { CATEGORIES } from "../data/categories";
import { allHitsPeople } from "../data/hitsby";
import { RECITERS } from "../data/reciters";
import { href } from "../lib/route";
import { clearSearches, recentSearches, rememberSearch } from "../lib/search-history";
import { usePrefs } from "../store/prefs";
import { CATEGORY_ICON } from "./CategoriesView";
import { HitsFace, ReciterFace } from "./HomeView";
import { SearchField } from "./TopBar";

/** Islamic picks — shown only while the Islamic category is enabled */
const ISLAMIC_PICKS = [
  "Naat sharif",
  "Qawwali",
  // The biggest Maulana / Qari / Mufti names — tap to search their bayan & recitation
  "Mufti Salman Azhari",
  "Qari Ahmed Ali Falahi",
  "Dr. Zakir Naik",
  "Maulana Tariq Jameel",
  "Peer Ajmal Raza Qadri",
  "Mufti Menaz",
  "Maulana Tariq Masood",
  "Qari Mishary Rashid Alafasy",
  "Dr. Israr Ahmed",
];

/** Singer picks per category — each shown only while its category is enabled */
const CATEGORY_PICKS: Record<string, string[]> = {
  bollywood: ["Arijit Singh", "Badshah", "Kishore Kumar"],
  wedding: ["Wedding DJ songs", "Neha Kakkar"],
  punjabi: ["Punjabi songs", "Diljit Dosanjh"],
  devotional: ["Bhajan songs", "Anuradha Paudwal"],
  party: ["Party DJ songs", "DJ Chetas"],
  retro: ["Old Bollywood songs", "Kishore Kumar", "Mohammed Rafi"],
  english: ["English pop hits", "Ed Sheeran"],
};

/**
 * Dynamic Quick picks for the categories currently switched on: the Islamic
 * scholar names only when Islamic is enabled, plus the singer picks of every
 * other enabled category. Duplicates (e.g. Badshah) appear once.
 */
function defaultPicks(shown: { id: string; singers: string[] }[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (q: string) => {
    const key = q.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(q);
    }
  };
  if (shown.some((c) => c.id === "islamic")) ISLAMIC_PICKS.forEach(add);
  for (const c of shown) {
    if (c.id === "islamic") continue;
    (CATEGORY_PICKS[c.id] ?? c.singers.slice(0, 2)).forEach(add);
  }
  return out;
}

/** Section heading in the Settings style: dark and bold on the page grey */
function SectionTitle({ children }: { children: string }) {
  return <h2 className="px-2 text-[16px] font-bold text-ink">{children}</h2>;
}

export function SearchTabView() {
  const hidden = usePrefs((s) => s.hidden);
  const shown = CATEGORIES.filter((c) => !hidden.includes(c.id));
  const onlyIslamic = shown.length === 1 && shown[0].id === "islamic";
  // The visitor's own searched terms lead Quick picks, then the dynamic
  // picks for the categories currently switched on
  const [terms, setTerms] = useState<string[]>(() => recentSearches());
  const picks = [
    ...terms,
    ...defaultPicks(shown).filter((q) => !terms.some((t) => t.toLowerCase() === q.toLowerCase())),
  ];

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 pt-6 pb-10 sm:px-6">
      <h1 className="px-2 text-[34px] leading-none font-extrabold tracking-[-0.02em]">Search</h1>
      <div className="mt-4 px-2">
        <SearchField autoFocus />
      </div>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <SectionTitle>Quick picks</SectionTitle>
          {terms.length > 0 && (
            <button
              type="button"
              onClick={() => setTerms(clearSearches())}
              aria-label="Clear search history"
              className="flex min-h-9 flex-none items-center gap-1 rounded-full px-2.5 text-[14px] font-semibold text-ink-2 transition hover:bg-ink/[0.06] hover:text-accent active:scale-95"
            >
              <XIcon size={15} weight="bold" />
              <span>Clear</span>
            </button>
          )}
        </div>
        {picks.length === 0 ? (
          <p className="mt-2.5 px-2 text-[14.5px] text-ink-2">
            Turn on a category in Settings to see picks here.
          </p>
        ) : (
        <div className="mt-2.5 overflow-hidden rounded-[26px] bg-white">
          <ul>
            {picks.map((q, i) => (
              <Fragment key={q}>
                {i > 0 && <div className="mr-5 ml-[60px] h-px bg-black/[0.06]" aria-hidden="true" />}
                <li>
                  <a
                    href={href.search(q)}
                    onClick={() => setTerms(rememberSearch(q))}
                    className="flex w-full items-center gap-4 px-5 py-[13px] active:bg-ink/[0.04]"
                  >
                    <MagnifyingGlassIcon size={24} className="flex-none text-ink" />
                    <span className="min-w-0 flex-1 truncate text-[16.5px]">{q}</span>
                    <CaretRightIcon size={19} className="flex-none text-ink-2/50" />
                  </a>
                </li>
              </Fragment>
            ))}
          </ul>
        </div>
        )}
      </section>

      <section className="mt-9">
        <SectionTitle>Browse by category</SectionTitle>
        {shown.length === 0 ? (
          <p className="mt-2.5 px-2 text-[14.5px] text-ink-2">
            All categories are switched off. Change that in Settings.
          </p>
        ) : (
          <ul className="mt-2.5 grid grid-cols-2 gap-3 sm:gap-4">
            {shown.map((c) => {
              const Glyph = CATEGORY_ICON[c.id] ?? MusicNotesIcon;
              const onDark = c.color.fg.toLowerCase().startsWith("#fff");
              const chipBg = onDark ? "rgb(255 255 255 / 0.24)" : "rgb(22 24 26 / 0.12)";
              return (
                <li key={c.id} className="h-full">
                  <a
                    href={href.category(c.id)}
                    className="group relative flex h-full min-h-[158px] flex-col overflow-hidden rounded-[20px] p-4 shadow-[0_14px_32px_rgb(28_28_30/0.16)] transition-transform duration-200 hover:-translate-y-1 sm:p-5"
                    style={{ background: c.color.bg, color: c.color.fg }}
                  >
                    <Glyph
                      size={110}
                      weight="fill"
                      aria-hidden="true"
                      className="absolute -right-4 -bottom-4 opacity-[0.16] transition-transform duration-300 group-hover:scale-110"
                    />
                    <span className="grid size-11 place-items-center rounded-[12px]" style={{ background: chipBg }}>
                      <Glyph size={22} weight="fill" />
                    </span>
                    <span className="relative mt-3 block text-[17px] leading-[1.15] font-extrabold tracking-[-0.01em]">
                      {c.name}
                    </span>
                    <span className="relative mt-1 line-clamp-2 block text-[13.5px] leading-snug opacity-80">
                      {c.blurb}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-9">
        <SectionTitle>{onlyIslamic ? "Islamic Reciters" : "Hits By"}</SectionTitle>
        <div className="no-scrollbar -mx-4 mt-2 overflow-x-auto sm:-mx-6">
          <div className="flex w-max gap-4 py-1 pl-6 pr-10 sm:pl-8 sm:pr-12">
            {onlyIslamic
              ? RECITERS.map((r) => <ReciterFace key={r.name} reciter={r} />)
              : allHitsPeople(usePrefs.getState().customHits, usePrefs.getState().hiddenHits).map((p) => (
                  <HitsFace key={p.id} person={p} />
                ))}
          </div>
        </div>
      </section>
    </div>
  );
}
