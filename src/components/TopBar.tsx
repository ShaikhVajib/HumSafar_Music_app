import { GearSixIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { useLiveSuggest } from "../lib/use-live-suggest";
import { go, href, useRoute } from "../lib/route";
import { rememberSearch } from "../lib/search-history";
import { cn } from "../utils/cn";
import { Logo } from "./Rack";

export const SEARCH_FIELD = "search-field";

/**
 * The iOS-style search field: grey fill, rounded corners, magnifying glass,
 * and a clear button once there is text. Typing only shows suggestions;
 * the search runs when you press Enter or tap a suggestion.
 */
export function SearchField({ autoFocus = false }: { autoFocus?: boolean }) {
  const route = useRoute((s) => s.route);
  const [text, setText] = useState(route.name === "search" ? route.query : "");
  const [focused, setFocused] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (route.name === "search") {
      if (document.activeElement !== field.current) setText(route.query);
    } else if (route.name === "searchtab") {
      if (document.activeElement !== field.current) setText("");
    }
  }, [route]);

  const commit = (value: string) => {
    const query = value.trim();
    const searching = useRoute.getState().route.name === "search";
    if (query.length >= 2) {
      rememberSearch(query);
      go(href.search(query), searching);
    } else if (!query && searching) go(href.searchtab, true);
  };

  const live = useLiveSuggest(text, focused);
  const suggestions = live.terms;
  const card = live.card;

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        setFocused(false);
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
        aria-autocomplete="list"
        placeholder="Songs, artists, lyrics…"
        onFocus={() => setFocused(true)}
        onBlur={() => window.setTimeout(() => setFocused(false), 150)}
        onChange={(e) => {
          setText(e.target.value);
          setFocused(true);
        }}
        className={cn(
          "h-11 w-full rounded-[12px] bg-ink/[0.07] pr-10 pl-10 text-[17px] font-normal placeholder:text-ink-2 focus-visible:bg-ink/10 focus-visible:outline-none",
        )}
      />
      {text && (
        <button
          type="button"
          aria-label="Clear search"
          onMouseDown={(e) => e.preventDefault()}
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
      {(suggestions.length > 0 || card) && (
        <ul
          role="listbox"
          aria-label="Search suggestions"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-[16px] bg-white py-1 shadow-[0_16px_40px_rgb(0_0_0/0.18)] ring-1 ring-black/[0.06]"
        >
          {card && (
            <li>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setText(card.title);
                  setFocused(false);
                  commit(card.title);
                  field.current?.blur();
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-ink/[0.05]"
              >
                {card.thumb ? (
                  <img src={card.thumb} alt="" className="size-11 flex-none rounded-full object-cover ring-1 ring-black/[0.06]" />
                ) : (
                  <span className="grid size-11 flex-none place-items-center rounded-full bg-ink/[0.07] text-ink-2">
                    <MagnifyingGlassIcon size={18} />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-bold text-ink">{card.title}</span>
                  <span className="block truncate text-[13.5px] text-ink-2">{card.description}</span>
                </span>
              </button>
            </li>
          )}
          {suggestions.map((s) => (
            <li key={s}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setText(s);
                  setFocused(false);
                  commit(s);
                  field.current?.blur();
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[16px] text-ink hover:bg-ink/[0.05]"
              >
                <MagnifyingGlassIcon size={16} className="flex-none text-ink-2" />
                <span className="min-w-0 truncate">{s}</span>
              </button>
            </li>
          ))}
        </ul>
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
