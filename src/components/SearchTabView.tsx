import { CaretRightIcon, MusicNotesIcon, QueueIcon as PlaylistIcon } from "@phosphor-icons/react";
import { cardGradient, CATEGORIES } from "../data/categories";
import { allHitsPeople } from "../data/hitsby";
import { RECITERS } from "../data/reciters";
import { href } from "../lib/route";
import { usePrefs } from "../store/prefs";
import { CATEGORY_ICON } from "./CategoriesView";
import { HitsFace, ReciterFace } from "./HomeView";
import { SearchField } from "./TopBar";

/** Section heading in the Settings style: dark and bold on the page grey */
function SectionTitle({ children }: { children: string }) {
  return <h2 className="px-2 text-[16px] font-bold text-ink">{children}</h2>;
}

export function SearchTabView() {
  const hidden = usePrefs((s) => s.hidden);
  const shown = CATEGORIES.filter((c) => !hidden.includes(c.id));
  const onlyIslamic = shown.length === 1 && shown[0].id === "islamic";

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 pt-6 pb-10 sm:px-6">
      <h1 className="px-2 text-[34px] leading-none font-extrabold tracking-[-0.02em]">Search</h1>
      <div className="mt-4 px-2">
        <SearchField autoFocus />
      </div>

      <section className="mt-8">
        <a
          href={href.findPlaylists()}
          className="flex items-center gap-4 rounded-[20px] bg-white px-5 py-4 shadow-[0_2px_14px_rgb(0_0_0/0.06)] active:scale-[0.99]"
        >
          <span className="grid size-11 flex-none place-items-center rounded-[12px] bg-accent text-white">
            <PlaylistIcon size={22} weight="bold" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold">Find playlists</span>
            <span className="block text-[13.5px] text-ink-2">Ready-made YouTube playlists you can save</span>
          </span>
          <CaretRightIcon size={19} className="flex-none text-ink-2/50" />
        </a>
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
              const onDark = true;
              const chipBg = onDark ? "rgb(255 255 255 / 0.24)" : "rgb(22 24 26 / 0.12)";
              return (
                <li key={c.id} className="h-full">
                  <a
                    href={href.category(c.id)}
                    className="group relative flex h-full min-h-[158px] flex-col overflow-hidden rounded-[20px] p-4 shadow-[0_14px_32px_rgb(28_28_30/0.16)] transition-transform duration-200 hover:-translate-y-1 sm:p-5"
                    style={{ background: cardGradient(c.color), color: "#ffffff" }}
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
