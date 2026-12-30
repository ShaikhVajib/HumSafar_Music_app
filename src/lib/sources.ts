import type { Side, Track } from "../types";
import { plain } from "./format";
import { isReligiousTrack } from "./relevance";
import { getJson } from "./net";

const enc = encodeURIComponent;

function unique(tracks: Track[]): Track[] {
  const seen = new Set<string>();
  return tracks.filter((t) => {
    const key = plain(`${t.title} ${t.artist}`);
    if (seen.has(t.id) || seen.has(key)) return false;
    seen.add(t.id);
    seen.add(key);
    return true;
  });
}

/** Alternates between lists so no single source fills the top */
function weave(lists: Track[][]): Track[] {
  const out: Track[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) for (const list of lists) if (list[i]) out.push(list[i]);
  return unique(out);
}

/** Runs several lookups and keeps whatever worked. Throws only if everything failed. */
async function gather(jobs: Promise<Track[]>[]): Promise<Track[][]> {
  const done = await Promise.allSettled(jobs);
  const ok = done.flatMap((d) => (d.status === "fulfilled" ? [d.value] : []));
  if (!ok.length) throw new Error("all sources failed");
  return ok;
}

// ---- Audius: full songs that independent artists upload for free ----

const AUDIUS = "https://api.audius.co/v1/tracks";

interface AudiusTrack {
  id: string;
  title: string;
  duration: number;
  permalink?: string;
  is_stream_gated?: boolean;
  is_streamable?: boolean;
  user: { name: string };
  artwork?: Record<string, unknown> | null;
}

function fromAudius(list: AudiusTrack[]): Track[] {
  return list
    .filter((t) => !t.is_stream_gated && t.is_streamable !== false && t.duration >= 60 && t.duration <= 900)
    .map((t) => {
      const art = t.artwork?.["480x480"];
      return {
        id: `audius:${t.id}`,
        source: "audius" as const,
        sourceId: t.id,
        title: t.title.trim(),
        artist: t.user.name.trim(),
        duration: t.duration,
        art: typeof art === "string" ? art : undefined,
        url: `${AUDIUS}/${t.id}/stream?app_name=HumSafar`,
        link: t.permalink ? `https://audius.co${t.permalink}` : undefined,
      };
    });
}

export async function searchAudius(query: string, signal?: AbortSignal, limit = 25, offset = 0): Promise<Track[]> {
  const data = await getJson<{ data: AudiusTrack[] }>(
    `${AUDIUS}/search?query=${enc(query)}&limit=${limit}${offset ? `&offset=${offset}` : ""}&app_name=HumSafar`,
    signal,
  );
  return unique(fromAudius(data.data ?? []));
}

async function trendingAudius(genre: string): Promise<Track[]> {
  const data = await getJson<{ data: AudiusTrack[] }>(
    `${AUDIUS}/trending?genre=${enc(genre)}&time=month&limit=30&app_name=HumSafar`,
  );
  return fromAudius(data.data ?? []);
}

// ---- Jamendo, through Openverse: Creative Commons music, no account needed ----
// Openverse allows about 10 searches a day per person, so this only runs when asked for.

interface OpenverseTrack {
  id: string;
  title: string;
  creator: string | null;
  duration: number | null;
  url: string;
  thumbnail: string | null;
  license: string;
  license_version: string | null;
  foreign_landing_url: string;
}

export async function searchJamendo(query: string, signal?: AbortSignal, limit = 20): Promise<Track[]> {
  const data = await getJson<{ results: OpenverseTrack[] }>(
    `https://api.openverse.org/v1/audio/?source=jamendo&category=music&page_size=${limit}&q=${enc(query)}`,
    signal,
  );
  return unique(
    data.results
      .filter((t) => t.url && (t.duration ?? 0) >= 60_000 && (t.duration ?? 0) <= 900_000)
      .map((t) => ({
        id: `jamendo:${t.id}`,
        source: "jamendo" as const,
        sourceId: t.id,
        title: t.title,
        artist: t.creator ?? "Unknown artist",
        duration: Math.round((t.duration ?? 0) / 1000),
        art: t.thumbnail ?? undefined,
        url: t.url,
        link: t.foreign_landing_url,
        license: `CC ${t.license.toUpperCase()}${t.license_version ? ` ${t.license_version}` : ""}`,
      })),
  );
}

// ---- iTunes: clean song names, album art and 30-second previews ----

interface ItunesSong {
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName?: string;
  releaseDate?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
}

export async function searchItunes(query: string, signal?: AbortSignal, limit = 25, offset = 0): Promise<Track[]> {
  const data = await getJson<{ results: ItunesSong[] }>(
    `https://itunes.apple.com/search?media=music&entity=song&country=IN&limit=${limit}${offset ? `&offset=${offset}` : ""}&term=${enc(query)}`,
    signal,
  );
  return unique(
    data.results
      .filter((s) => s.previewUrl)
      .map((s) => ({
        id: `itunes:${s.trackId}`,
        source: "itunes" as const,
        sourceId: String(s.trackId),
        title: s.trackName,
        artist: s.artistName,
        film: s.collectionName
          ?.replace(/\s*[([].*?(soundtrack|score).*?[)\]]/gi, "")
          .replace(/\s+-\s+(single|ep)$/i, ""),
        year: s.releaseDate ? Number(s.releaseDate.slice(0, 4)) : undefined,
        duration: s.trackTimeMillis ? Math.round(s.trackTimeMillis / 1000) : undefined,
        art: s.artworkUrl100?.replace("100x100bb", "600x600bb"),
        url: s.previewUrl,
        link: s.trackViewUrl,
      })),
  );
}

interface ChartEntry {
  "im:name": { label: string };
  "im:artist": { label: string };
  "im:image": { label: string }[];
  "im:collection"?: { "im:name"?: { label: string } };
  id: { label: string; attributes: { "im:id": string } };
  link: { attributes: { rel: string; href: string } } | { attributes: { rel: string; href: string } }[];
}

/** 1263 is Apple's genre number for Bollywood */
async function chart(country: "in" | "us", genre?: number): Promise<Track[]> {
  const path = `${country}/rss/topsongs/limit=25${genre ? `/genre=${genre}` : ""}/json`;
  const data = await getJson<{ feed: { entry?: ChartEntry[] } }>(`https://itunes.apple.com/${path}`);
  return unique(
    (data.feed.entry ?? []).map((e) => {
      const links = Array.isArray(e.link) ? e.link : [e.link];
      const art = e["im:image"][e["im:image"].length - 1]?.label;
      const name = e["im:name"].label;
      const album = e["im:collection"]?.["im:name"]?.label.replace(/\s+-\s+(single|ep)$/i, "");
      return {
        id: `itunes:${e.id.attributes["im:id"]}`,
        source: "itunes" as const,
        sourceId: e.id.attributes["im:id"],
        title: name.replace(/\s*\((from|original)\b.*?\)/i, ""),
        artist: e["im:artist"].label,
        film: name.match(/\(from ["“]?(.+?)["”]?\)/i)?.[1] ?? (genre ? album?.replace(/\s*[([].*$/, "") : undefined),
        art: art?.replace(/\/\d+x\d+bb\.png$/, "/600x600bb.jpg"),
        url: links.find((l) => l.attributes.rel === "enclosure")?.attributes.href,
        link: e.id.label,
      };
    }),
  );
}

// ---- Radio Browser: a community directory of live stations ----

const RADIO_HOSTS = ["https://de1.api.radio-browser.info", "https://fi1.api.radio-browser.info", "https://all.api.radio-browser.info"];

interface Station {
  stationuuid: string;
  name: string;
  url_resolved: string;
  homepage: string;
  favicon: string;
  country: string;
  state: string;
  tags: string;
  codec: string;
  clickcount: number;
  geo_lat: number;
  geo_long: number;
}

const COUNTRY: Record<string, string> = {
  "The United Kingdom Of Great Britain And Northern Ireland": "United Kingdom",
  "The United States Of America": "United States",
  "The United Arab Emirates": "UAE",
};

async function radio<T>(path: string, signal?: AbortSignal): Promise<T> {
  let last: unknown;
  for (const host of RADIO_HOSTS) {
    try {
      return await getJson<T>(`${host}/json/${path}`, signal, 7000);
    } catch (err) {
      if (signal?.aborted) throw err;
      last = err;
    }
  }
  throw last;
}

async function stations(query: string, signal?: AbortSignal, limit = 40): Promise<Track[]> {
  const list = await radio<Station[]>(
    `stations/search?hidebroken=true&is_https=true&order=clickcount&reverse=true&limit=${limit}&${query}`,
    signal,
  );
  return list
    .filter(
      (s) =>
        // "UNKNOWN" codec is usually a working stream the directory could
        // not identify (All India Radio feeds, incl. Akashvani Surat)
        // HLS (.m3u8) stations are welcome too: the player streams them
        (/mp3|aac/i.test(s.codec) || s.codec === "UNKNOWN") &&
        s.url_resolved.startsWith("https"),
    )
    .map((s) => {
      const tags = s.tags
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 2 && t.length < 18)
        .slice(0, 2)
        .join(", ");
      const squashed = s.name.toLowerCase().replace(/[^a-z]/g, "");
      const niceTitle = squashed.includes("latamangeshkar")
        ? "Lata Mangeshkar Radio"
        : squashed === "mohammedrafi" || squashed === "rafihitsongs"
          ? "Mohammed Rafi Radio"
          : s.name
              .replace(/^[\s#*\-_.]+/, "")
              .replace(/\s*[|(\[].*$/, "")
              .replace(/^(.{3,}?)(\s+[-–]\s+|:\s).*$/, "$1")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 60);
      const country = COUNTRY[s.country] ?? s.country;
      const place = [s.state, country].filter(Boolean).join(", ");
      return {
        id: `radio:${s.stationuuid}`,
        source: "radio" as const,
        sourceId: s.stationuuid,
        title: niceTitle,
        artist: [place, tags].filter(Boolean).join(": ") || "Live station",
        art: s.favicon.startsWith("https") ? s.favicon : undefined,
        geoLat: s.geo_lat || undefined,
        geoLong: s.geo_long || undefined,
        url: s.url_resolved,
        link: s.homepage || undefined,
      };
    })
    .filter((t) => t.title.length > 1);
}

export const searchRadio = async (query: string, signal?: AbortSignal) =>
  unique(await stations(`name=${enc(query)}`, signal, 20));

/** The directory ranks stations by plays, so tell it when someone tunes in */
export function countRadioPlay(id: string): void {
  void radio(`url/${id}`).catch(() => undefined);
}

// ---- Live tapes ----

const DESI = /\b(bollywood|hindi|desi|punjabi|india|indian|bhangra|sitar|tabla|raga?|sufi|qawwali|arijit|bombay|mumbai|delhi|ishq|dil|pyaar)\b/i;

const latinOnly = (t: Track) => !/[\u0370-\u1fff\u2e80-\uffff]/.test(t.title + t.artist);

/** Ghazal Night keeps only real ghazals: ghazal-titled tracks and the great ghazal voices */
const GHAZAL_VOICES = /jagjit|mehdi hassan|talat aziz|ghulam ali|begum akhtar|nusrat|pankaj udhas|anup jalota|abida parveen|farida khanum|rahat fateh|hina nasrullah|malika pukhraj/;
export const isGhazal = (t: Track) => {
  const hay = `${t.title} ${t.artist} ${t.film ?? ""}`.toLowerCase();
  return hay.includes("ghazal") || GHAZAL_VOICES.test(hay);
};

/** Shayari keeps only shayari / verses / poetry tracks, not plain songs that share a word */
export const isShayari = (t: Track) => /shayar|sher o|poetry|mushaira/.test(`${t.title} ${t.artist} ${t.film ?? ""}`.toLowerCase());

/** The exact calming videos pinned to the front of Relaxing & Soul */
const CALM_SEEDS: Track[] = [
  {
    id: "youtube:pKpDkgWgzk4",
    source: "youtube",
    sourceId: "pKpDkgWgzk4",
    title: "Fernweh (Live Performance)",
    artist: "Lynnic, ItsArius & Malte Marten",
    art: "https://i.ytimg.com/vi/pKpDkgWgzk4/hqdefault.jpg",
    link: "https://www.youtube.com/watch?v=pKpDkgWgzk4",
  },
  {
    id: "youtube:j_3C0z96GE0",
    source: "youtube",
    sourceId: "j_3C0z96GE0",
    title: "Healing Frequency Meditation (1111 Hz) — Handpan",
    artist: "Malte Marten & Lynxk",
    art: "https://i.ytimg.com/vi/j_3C0z96GE0/hqdefault.jpg",
    link: "https://www.youtube.com/watch?v=j_3C0z96GE0",
  },
  {
    id: "youtube:hlWiI4xVXKY",
    source: "youtube",
    sourceId: "hlWiI4xVXKY",
    title: "Sunny Mornings — Piano, Guitar & Bird Sounds",
    artist: "Soothing Relaxation",
    art: "https://i.ytimg.com/vi/hlWiI4xVXKY/hqdefault.jpg",
    link: "https://www.youtube.com/watch?v=hlWiI4xVXKY",
  },
];

/** Surat (the user's home city) — its FM stations lead the radio list */
const SURAT = { lat: 21.1702, lon: 72.8311 };

function distKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Surat FM brands in the order they should appear (by frequency) */
function suratBrandRank(hay: string): number {
  if (hay.includes("radio city")) return 0;
  if (hay.includes("big fm")) return 1;
  if (hay.includes("my fm")) return 2;
  if (hay.includes("radio mirchi") || hay.includes("mirchi")) return 3;
  if (hay.includes("akashvani") || hay.includes("all india radio") || hay.includes("vividh bharati")) return 4;
  return 5;
}

/**
 * Location tiers for radio ordering, best first:
 * 0 Surat FM brands · 1 anything in/near Surat · 2 Gujarat (Bollywood
 * first) · 3 the Lata Mangeshkar & Mohammed Rafi legend stations ·
 * 4 Bollywood anywhere · 5 everything else
 */
export function radioTier(t: Track): number {
  const hay = `${t.title} ${t.artist}`.toLowerCase();
  const d = t.geoLat != null && t.geoLong != null ? distKm(t.geoLat, t.geoLong, SURAT.lat, SURAT.lon) : Infinity;
  const inSurat = d <= 60 || /\bsurat\b/.test(hay);
  const isBrand = suratBrandRank(hay) < 5;
  if (isBrand && inSurat) return 0;
  if (inSurat) return 1;
  if (/guj[aā]r[aā]t|ahmedabad|vadodara|rajkot|bhavnagar|jamnagar|gandhinagar|godhra|junagadh|anand|bharuch|navsari/.test(hay)) return 2;
  // The two legend stations the user asked for by name in Live Radio
  if (/\blata\b|mangeshkar|mohammed\s+rafi|rafi\s+(radio|hit)|ghazal/.test(hay)) return 3;
  if (hay.includes("bollywood")) return 4;
  return 5;
}

/** Stable-friendly compare: tiers first, then frequency order / Bollywood */
export function radioRankCompare(a: Track, b: Track): number {
  const ta = radioTier(a);
  const tb = radioTier(b);
  if (ta !== tb) return ta - tb;
  if (ta === 0) return suratBrandRank(`${a.title} ${a.artist}`.toLowerCase()) - suratBrandRank(`${b.title} ${b.artist}`.toLowerCase());
  if (ta === 3) {
    const legend = (t: Track) => (`${t.title} ${t.artist}`.toLowerCase().includes("lata") ? 0 : 1);
    return legend(a) - legend(b);
  }
  if (ta === 2) {
    const bolly = (t: Track) => (`${t.title} ${t.artist}`.toLowerCase().includes("bollywood") ? 1 : 0);
    return bolly(b) - bolly(a);
  }
  return 0;
}

async function loadSide(kind: "charts" | "radio" | "free" | "bgm" | "lofi" | "calm" | "ghazal" | "shayari", side: Side): Promise<Track[]> {
  if (kind === "charts") return side === "A" ? chart("in", 1263) : chart("us");
  // Genre-only stations: these fetch nothing but the sound they promise
  if (kind === "bgm") {
    const lists =
      side === "A"
        ? await gather([searchAudius("NCS"), searchAudius("instrumental background"), searchAudius("BGM instrumental")])
        : await gather([searchAudius("electronic beats"), searchAudius("phonk instrumental"), searchAudius("trap instrumental")]);
    return weave(lists).slice(0, 24);
  }
  if (kind === "lofi") {
    // Real lofi songs with vocals, not beat tapes
    const lists =
      side === "A"
        ? await gather([searchItunes("lofi songs", undefined, 30), searchItunes("lofi english songs", undefined, 25)])
        : await gather([searchItunes("lofi bollywood songs", undefined, 30), searchItunes("lofi covers", undefined, 25)]);
    return weave(lists).slice(0, 24);
  }
  if (kind === "calm") {
    const lists =
      side === "A"
        ? await gather([searchAudius("relaxing piano"), searchAudius("soulful acoustic"), searchAudius("calm ambient"), searchAudius("handpan")])
        : await gather([searchAudius("meditation music"), searchAudius("peaceful piano"), searchAudius("healing sounds")]);
    const tracks = weave(lists).slice(0, 24);
    return side === "A" ? [...CALM_SEEDS, ...tracks] : tracks;
  }
  if (kind === "ghazal") {
    // Ghazal Night: only the ghazal voices and ghazal collections
    const lists =
      side === "A"
        ? await gather([
            searchItunes("Jagjit Singh ghazal", undefined, 30),
            searchItunes("Mehdi Hassan ghazal", undefined, 30),
            searchItunes("ghazal songs", undefined, 25),
          ])
        : await gather([
            searchItunes("Ghulam Ali ghazal", undefined, 30),
            searchItunes("Begum Akhtar ghazal", undefined, 25),
            searchItunes("Pankaj Udhas ghazal", undefined, 25),
            searchItunes("Nusrat Fateh Ali Khan ghazal", undefined, 25),
          ]);
    return weave(lists).filter(isGhazal).slice(0, 24);
  }
  if (kind === "shayari") {
    // Shayari: spoken verses and poetry tracks only
    const lists =
      side === "A"
        ? await gather([
            searchItunes("shayari", undefined, 30),
            searchItunes("urdu shayari", undefined, 25),
            searchItunes("shayari poetry", undefined, 25),
          ])
        : await gather([
            searchItunes("romantic shayari", undefined, 30),
            searchItunes("urdu shayari", undefined, 25),
            searchItunes("sad shayari", undefined, 25),
          ]);
    return weave(lists).filter(isShayari).slice(0, 24);
  }
  if (kind === "radio") {
    if (side === "A") {
      // Bollywood side: Gujarat stations first (the Bollywood ones at the
      // very top), then the rest of Bollywood and Indian radio
      const lists = await gather([
        stations("countrycode=IN&state=Gujarat"),
        stations("name=Surat"),
        stations("tag=bollywood"),
        stations("tag=ghazal"),
        stations("language=hindi"),
      ]);
      // Lata Mangeshkar & Mohammed Rafi radio: real directory stations,
      // kept only when they really are those legend stations
      const legendLists = await gather([
        stations("name=latamangeshkar"),
        stations("name=Mohammed"),
        stations("name=Rafi"),
      ]).catch(() => [] as Track[][]);
      const seenLegend = new Set<string>();
      const legends = weave(legendLists)
        .filter((t) => radioTier(t) === 3)
        .filter((t) => {
          if (seenLegend.has(t.title)) return false;
          seenLegend.add(t.title);
          return true;
        });
      return weave([...lists, legends])
        .sort(radioRankCompare)
        .slice(0, 24);
    }
    const lists = await gather([
      stations("countrycode=GB&language=english&tag=pop"),
      stations("countrycode=US&language=english&tag=pop"),
      stations("countrycode=GB&language=english&tag=rock"),
    ]);
    return weave(lists).slice(0, 24);
  }
  if (side === "A") {
    const lists = await gather(["bollywood", "punjabi", "urdu", "bhangra", "indian", "sitar", "sufi"].map((q) => searchAudius(q)));
    return weave(lists)
      .filter((t) => DESI.test(`${t.title} ${t.artist}`))
      .slice(0, 25);
  }
  const lists = await gather(["Pop", "Rock", "Alternative", "R&B/Soul"].map(trendingAudius));
  return weave(lists).filter(latinOnly).slice(0, 25);
}

const KEEP_FOR = 10 * 60 * 1000;
const loaded = new Map<string, { at: number; job: Promise<Track[]> }>();

export function liveSide(kind: "charts" | "radio" | "free" | "bgm" | "lofi" | "calm" | "ghazal" | "shayari", side: Side, refresh = false): Promise<Track[]> {
  const key = `${kind}/${side}`;
  const hit = loaded.get(key);
  if (hit && !refresh && Date.now() - hit.at < KEEP_FOR) return hit.job;
  const job = loadSide(kind, side).then((tracks) => {
    // No bhajans/bayans in a long-drive list: religious tracks belong only
    // to religion categories. Ghazal Night (sufi colour) and radio exempt.
    const clean =
      kind === "ghazal" || kind === "radio" ? tracks : tracks.filter((t) => !isReligiousTrack(t));
    if (!clean.length) throw new Error("empty");
    return clean;
  });
  loaded.set(key, { at: Date.now(), job });
  job.catch(() => loaded.delete(key));
  return job;
}

/** Drops the in-memory chart/station cache (Settings → Clear cache) */
export function clearLiveCache() {
  loaded.clear();
}
