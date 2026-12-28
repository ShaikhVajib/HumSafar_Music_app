import { GearSixIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { go, href, useRoute } from "../lib/route";
import { rememberSearch } from "../lib/search-history";
import { cn } from "../utils/cn";
import { Logo } from "./Rack";

export const SEARCH_FIELD = "search-field";

/**
 * The iOS-style search field: grey fill, rounded corners, magnifying glass,
 * and a clear button once there is text. Typing takes you to the results.
 */
export function SearchField({ autoFocus = false }: { autoFocus?: boolean }) {
  const route = useRoute((s) => s.route);
  const [text, setText] = useState(route.name === "search" ? route.query : "");
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef(0);

  useEffect(() => {
    if (route.name === "search") {
      if (document.activeElement !== field.current) setText(route.query);
    } else if (route.name === "searchtab") {
      if (document.activeElement !== field.current) setText("");
    }
  }, [route]);

  const commit = (value: string) => {
    window.clearTimeout(timer.current);
    const query = value.trim();
    const searching = useRoute.getState().route.name === "search";
    if (query.length >= 2) {
      rememberSearch(query);
      go(href.search(query), searching);
    }
    else if (!query && searching) go(href.searchtab, true);
  };

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        commit(text);
        field.current?.blur();
      }}
    >
      <MagnifyingGlassIcon
        size={18}
        weight="bold"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-2"
      />
      <input
        ref={field}
        id={SEARCH_FIELD}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        autoFocus={autoFocus}
        value={text}
        aria-label="Search songs, films and singers, or paste a YouTube link"
        placeholder="Songs, artists, lyrics…"
        onChange={(e) => {
          const value = e.target.value;
          setText(value);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => commit(value), 1200);
        }}
        className={cn(
          "h-11 w-full rounded-[12px] bg-ink/[0.07] pr-10 pl-10 text-[17px] font-normal placeholder:text-ink-2 focus-visible:bg-ink/10 focus-visible:outline-none",
        )}
      />
      {text && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setText("");
            commit("");
            field.current?.focus();
          }}
          className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-black/25 text-white"
        >
          <XIcon size={13} weight="bold" />
        </button>
      )}
    </form>
  );
}

function SettingsButton() {
  return (
    <button
      type="button"
      onClick={() => go(href.settings)}
      aria-label="Settings"
      className="grid size-10 flex-none place-items-center rounded-full bg-ink/[0.06] text-ink hover:bg-ink/10"
    >
      <GearSixIcon size={20} weight="bold" />
    </button>
  );
}

/**
 * The slim frosted bar at the top of every screen. On desktop the sidebar
 * carries the brand, so the bar only holds settings there.
 */
export function TopBar() {
  const route = useRoute((s) => s.route);
  // The Settings page carries its own header (back + title), like a native settings screen
  if (route.name === "settings") return null;
  return (
    <div className="bar sticky top-0 z-30 shrink-0 border-b border-ink/[0.08] bg-metal/75 backdrop-blur-xl">
      <div className="flex items-center gap-3 px-4 pt-[calc(10px+env(safe-area-inset-top))] pb-2.5 md:px-6">
        <div className="md:hidden">
          <Logo className="text-[22px]" />
        </div>
        <span className="flex-1" />
        <SettingsButton />
      </div>
    </div>
  );
}
