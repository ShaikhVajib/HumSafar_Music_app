/**
 * YouTube-style search help. Two live sources, both free and keyless:
 *  - YouTube's own autocomplete (phrases while typing), loaded as JSONP so it
 *    works from the web page and the Android app alike
 *  - Wikipedia's photo + short description for a person, shown as a card
 *    like "Emraan Hashmi · Indian actor" at the top of the suggestions
 * Results are cached per query. When a source is unreachable the caller falls
 * back to the built-in phrases in search-suggest.ts.
 */

export interface PersonCard {
  title: string;
  description: string;
  thumb?: string;
  url: string;
}

/** Devanagari suggestions are dropped: the app is English-only */
const NON_ENGLISH = /[\u0900-\u097F]/;

/** Words that describe what to find rather than who, so they are dropped before looking up a person */
const NOISE = new Set(["song", "songs", "movie", "movies", "film", "new", "full", "video", "videos", "ka", "ke", "gana", "gaane", "hit", "hits", "trailer", "interview", "live", "lyrics", "mashup", "remix", "status"]);

const PERSON = /\b(actor|actress|singer|rapper|musician|composer|lyricist|playback|producer|director|poet|scholar|preacher|qari|cricketer|DJ|comedian|model|personality|Sufi|qawwal|reciter)\b/i;

const suggestCache = new Map<string, string[]>();
const cardCache = new Map<string, PersonCard | null>();

function remember<T>(map: Map<string, T>, key: string, value: T): T {
  if (map.size > 200) map.delete(map.keys().next().value as string);
  map.set(key, value);
  return value;
}

function jsonp<T>(url: string, timeoutMs: number): Promise<T | null> {
  return new Promise((resolve) => {
    const name = `hsJsonp${Math.random().toString(36).slice(2, 10)}`;
    const script = document.createElement("script");
    let done = false;
    const finish = (value: T | null) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      delete (window as unknown as Record<string, unknown>)[name];
      script.remove();
      resolve(value);
    };
    (window as unknown as Record<string, unknown>)[name] = (data: T) => finish(data);
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    script.onerror = () => finish(null);
    script.src = `${url}&callback=${name}`;
    document.head.appendChild(script);
  });
}

/** YouTube's autocomplete phrases for a query, English only */
export async function youtubeSuggest(query: string): Promise<string[]> {
  const q = query.replace(/\s+/g, " ").trim().toLowerCase();
  if (q.length < 2) return [];
  const cached = suggestCache.get(q);
  if (cached) return cached;
  const url = `https://clients1.google.com/complete/search?client=youtube&ds=yt&hl=en&gl=in&q=${encodeURIComponent(q)}`;
  // Response shape: [query, [[phrase, 0, [...]], ...], ...]
  const data = await jsonp<[string, [string, number, unknown][]]>(url, 4000);
  if (!data || !Array.isArray(data[1])) return [];
  const out: string[] = [];
  for (const row of data[1]) {
    const phrase = typeof row?.[0] === "string" ? row[0] : "";
    if (!phrase || NON_ENGLISH.test(phrase) || phrase.toLowerCase() === q) continue;
    if (!out.some((o) => o.toLowerCase() === phrase.toLowerCase())) out.push(phrase);
    if (out.length >= 8) break;
  }
  // Only cache real answers, so a slow network can recover on the next keystroke
  return out.length ? remember(suggestCache, q, out) : out;
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** A person card (photo + one-line description) when the query is clearly a person */
export async function personCard(query: string): Promise<PersonCard | null> {
  const words = query.replace(/\s+/g, " ").trim().toLowerCase().split(" ");
  const name = words.filter((w) => !NOISE.has(w));
  if (name.join(" ").length < 3 || name.length > 4) return null;
  const key = name.join(" ");
  if (cardCache.has(key)) return cardCache.get(key) ?? null;

  // Look at the first few articles: the top hit for a given name is often a
  // name page, so the first one that is a person (and has every typed word) wins
  const search = await getJson<[string, string[], string[], string[]]>(
    `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(key)}&limit=4&namespace=0&format=json&origin=*`,
  );
  const titles = (search?.[1] ?? []).filter((title) => name.every((w) => title.toLowerCase().includes(w))).slice(0, 3);
  for (const title of titles) {
    const summary = await getJson<{
      type?: string;
      title?: string;
      description?: string;
      thumbnail?: { source?: string };
      content_urls?: { desktop?: { page?: string } };
    }>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`);
    const description = summary?.description ?? "";
    if (summary && summary.type === "standard" && PERSON.test(description)) {
      return remember(cardCache, key, {
        title: summary.title ?? title,
        description: description.charAt(0).toUpperCase() + description.slice(1),
        thumb: summary.thumbnail?.source,
        url: summary.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
      });
    }
  }
  return remember(cardCache, key, null);
}
