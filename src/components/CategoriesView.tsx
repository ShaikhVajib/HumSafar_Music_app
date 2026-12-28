import {
  CrownIcon,
  FilmSlateIcon,
  FlowerIcon,
  GearSixIcon,
  HandHeartIcon,
  HeartIcon,
  MosqueIcon,
  MusicNotesIcon,
  SparkleIcon,
  TranslateIcon,
  type Icon,
} from "@phosphor-icons/react";
import { CATEGORIES } from "../data/categories";
import { go, href } from "../lib/route";
import { usePrefs } from "../store/prefs";
import { cn } from "../utils/cn";

/** The picture that goes with each category */
export const CATEGORY_ICON: Record<string, Icon> = {
  bollywood: FilmSlateIcon,
  wedding: HeartIcon,
  islamic: MosqueIcon,
  punjabi: HandHeartIcon,
  devotional: FlowerIcon,
  party: MusicNotesIcon,
  retro: CrownIcon,
  english: SparkleIcon,
};

export function CategoriesView() {
  const hidden = usePrefs((s) => s.hidden);
  const shown = CATEGORIES.filter((c) => !hidden.includes(c.id));

  return (
    <article className="jcard">
      <header className="px-5 pt-6 pb-2 md:px-8 md:pt-8">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-[34px] leading-none font-extrabold tracking-[-0.02em]">Browse</h1>
            <p className="mt-2 max-w-[56ch] text-[15.5px] leading-snug text-ink-2">
              Pick a category, then filter it by singer. Twenty songs arrive at a time, and you can load as many as you like.
            </p>
          </div>
        </div>
      </header>

      {shown.length === 0 ? (
        <div className="space-y-4 px-5 py-12 text-center @min-[640px]:px-8">
          <TranslateIcon size={40} weight="light" className="mx-auto text-ink-2" />
          <h2 className="text-[22px] font-bold">Every category is switched off</h2>
          <p className="mx-auto max-w-[46ch] text-[17px] text-ink-2">
            Turn one back on and it will show up here again.
          </p>
          <button
            type="button"
            onClick={() => go(href.settings)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-bold text-white hover:bg-accent-deep"
          >
            <GearSixIcon size={17} weight="bold" />
            <span>Open Settings</span>
          </button>
        </div>
      ) : (
        <ul className="grid gap-3.5 p-4 @min-[640px]:grid-cols-2 @min-[640px]:gap-4 @min-[640px]:p-6 @min-[900px]:grid-cols-3">
          {shown.map((c) => {
            const Glyph = CATEGORY_ICON[c.id] ?? MusicNotesIcon;
            const onDark = c.color.fg.toLowerCase().startsWith("#fff");
            const chipBg = onDark ? "rgb(255 255 255 / 0.24)" : "rgb(22 24 26 / 0.12)";
            return (
              <li key={c.id} className="h-full">
                <a
                  href={href.category(c.id)}
                  className="group relative flex h-full min-h-[156px] flex-col overflow-hidden rounded-[20px] p-5 shadow-[0_14px_32px_rgb(28_28_30/0.16)] transition-transform duration-200 hover:-translate-y-1"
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
                  <span className="relative mt-3 block text-[20px] leading-[1.15] font-extrabold tracking-[-0.01em]">{c.name}</span>
                  <span className="relative mt-1 line-clamp-2 block max-w-[46ch] text-[14.5px] leading-snug opacity-80">{c.blurb}</span>
                </a>
              </li>
            );
          })}
        </ul>
      )}

      <p className={cn("px-5 pb-6 text-[13.5px] text-ink-2 @min-[640px]:px-8")}>
        {hidden.length > 0
          ? `${hidden.length} categor${hidden.length === 1 ? "y is" : "ies are"} switched off. Change that in Settings.`
          : "Every category is on. Switch one off in Settings."}
      </p>
    </article>
  );
}
