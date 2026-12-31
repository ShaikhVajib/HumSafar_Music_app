import { useEffect, useState } from "react";
import { suggestTerms } from "./search-suggest";
import { personCard, youtubeSuggest, type PersonCard } from "./live-suggest";

interface LiveState {
  for: string;
  terms: string[];
  card: PersonCard | null;
}

/**
 * Suggestions for the text being typed. The built-in phrases show at once;
 * YouTube's live phrases and the person card replace them when they arrive.
 * Nothing here runs a search: the caller decides when to search.
 */
export function useLiveSuggest(text: string, enabled: boolean) {
  const q = text.replace(/\s+/g, " ").trim();
  const [live, setLive] = useState<LiveState>({ for: "", terms: [], card: null });

  useEffect(() => {
    if (!enabled || q.length < 2) return;
    let current = true;
    const timer = window.setTimeout(() => {
      void Promise.all([youtubeSuggest(q), personCard(q)]).then(([terms, card]) => {
        if (current) setLive({ for: q, terms, card });
      });
    }, 180);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [q, enabled]);

  if (!enabled || q.length < 2) return { terms: [] as string[], card: null as PersonCard | null };
  const fresh = live.for === q;
  const terms = fresh && live.terms.length ? live.terms : suggestTerms(q);
  return { terms, card: fresh ? live.card : null };
}
