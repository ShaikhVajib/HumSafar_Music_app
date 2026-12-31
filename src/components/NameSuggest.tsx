import { useLiveSuggest } from "../lib/use-live-suggest";
import { suggestNames } from "../lib/search-suggest";
import { NAME_SUGGESTIONS } from "../data/hitsby";

/**
 * Name help under the Hits By box, like YouTube search: a person card with
 * photo and role (from Wikipedia), then matching names. Tapping one fills
 * the box with the proper name.
 */
export function NameSuggest({
  query,
  exclude,
  onPick,
}: {
  query: string;
  exclude: string[];
  onPick: (name: string) => void;
}) {
  const live = useLiveSuggest(query, true);
  const local = suggestNames(query, NAME_SUGGESTIONS, exclude);
  const card = live.card && !exclude.some((n) => n.toLowerCase() === live.card?.title.toLowerCase()) ? live.card : null;
  const names = local.filter((n) => n !== card?.title);
  if (!card && names.length === 0) return null;

  return (
    <ul className="mt-2 overflow-hidden rounded-[14px] bg-ink/[0.03] ring-1 ring-black/[0.05]" aria-label="Name suggestions">
      {card && (
        <li>
          <button
            type="button"
            onClick={() => onPick(card.title)}
            className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-ink/[0.05]"
          >
            {card.thumb ? (
              <img src={card.thumb} alt="" className="size-10 flex-none rounded-full object-cover ring-1 ring-black/[0.06]" />
            ) : (
              <span className="size-10 flex-none rounded-full bg-ink/[0.07]" aria-hidden="true" />
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold">{card.title}</span>
              <span className="block truncate text-[13px] text-ink-2">{card.description}</span>
            </span>
          </button>
        </li>
      )}
      {names.map((n) => (
        <li key={n}>
          <button
            type="button"
            onClick={() => onPick(n)}
            className="flex min-h-10 w-full items-center px-3 text-left text-[15px] hover:bg-ink/[0.05]"
          >
            <span className="min-w-0 truncate">{n}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
