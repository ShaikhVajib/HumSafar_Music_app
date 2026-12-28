import { BooksIcon, HouseIcon, MagnifyingGlassIcon, RadioIcon, SquaresFourIcon, type Icon } from "@phosphor-icons/react";
import { href, useRoute, type Route } from "../lib/route";
import { useUi } from "../store/ui";
import { cn } from "../utils/cn";

interface Tab {
  label: string;
  to: string;
  icon: Icon;
  active: (r: Route) => boolean;
}

/** The five tabs at the bottom of the screen, like a native music app */
const TABS: Tab[] = [
  { label: "Listen Now", to: href.home, icon: HouseIcon, active: (r) => r.name === "home" || r.name === "hitsby" },
  { label: "Browse", to: href.categories, icon: SquaresFourIcon, active: (r) => r.name === "categories" || r.name === "category" },
  { label: "Search", to: href.searchtab, icon: MagnifyingGlassIcon, active: (r) => r.name === "search" || r.name === "searchtab" },
  { label: "Library", to: href.library, icon: BooksIcon, active: (r) => ["library", "liked", "recent", "playlist", "local"].includes(r.name) },
  { label: "Radio", to: href.tape("radio"), icon: RadioIcon, active: (r) => r.name === "tape" && r.id === "radio" },
];

export function TabBar() {
  const route = useRoute((s) => s.route);
  const deckOpen = useUi((s) => s.deckOpen);
  return (
    <nav
      aria-label="App"
      className={cn(
        "tabbar fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.06] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_36px_rgb(28_28_30/0.14)] transition-[border-radius] duration-300",
        deckOpen ? "rounded-t-none" : "rounded-t-[26px]",
      )}
    >
      <ul className="grid h-16 grid-cols-5 items-center px-1">
        {TABS.map(({ label, to, icon: Glyph, active }) => {
          const on = active(route);
          return (
            <li key={label}>
              <a
                href={to}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex min-h-[52px] flex-col items-center justify-center gap-[3px] rounded-full transition-colors active:scale-95",
                  on ? "text-accent" : "text-ink-2",
                )}
              >
                <Glyph size={23} weight="fill" />
                <span className="text-[10px] leading-none font-semibold">{label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
