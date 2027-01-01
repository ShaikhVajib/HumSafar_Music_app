import { CheckIcon, DownloadSimpleIcon, MagnifyingGlassIcon, MusicNotesIcon, PlusIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { go, href } from "../lib/route";
import { playlistTracks, searchPlaylists, SAVE_LIMIT, type YouTubePlaylist } from "../lib/youtube-playlists";
import { createPlaylist, useLibrary } from "../store/library";
import { toast } from "../store/ui";
import { Trouble, WaitingRows } from "./TrackRow";

const QUICK = [
  "Bollywood hits",
  "Arijit Singh",
  "Punjabi hits",
  "Old Bollywood",
  "Party DJ",
  "Ghazal",
  "Bhajan",
  "Naat sharif",
  "Quran recitation",
];

/**
 * Find ready-made YouTube playlists by name and save one into your own
 * playlists. The search runs only on Enter, a tap on Search or a quick pick.
 */
export function FindPlaylistsView({ query }: { query: string }) {
  const [text, setText] = useState(query);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  const [results, setResults] = useState<YouTubePlaylist[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const saved = useLibrary((s) => s.playlists);

  // The search reruns whenever the address carries a new query (or the same one again)
  useEffect(() => {
    const q = query.trim();
    setText(query);
    if (q.length < 2) {
      setStatus("idle");
      setResults([]);
      return;
    }
    let live = true;
    setStatus("loading");
    searchPlaylists(q)
      .then((found) => {
        if (!live) return;
        setResults(found);
        setStatus("ready");
      })
      .catch(() => {
        if (live) setStatus("failed");
      });
    return () => {
      live = false;
    };
  }, [query, run]);

  const submit = (value: string) => {
    const q = value.trim();
    if (q.length < 2) return;
    if (q === query.trim()) setRun((n) => n + 1);
    else go(href.findPlaylists(q));
  };

  const save = async (item: YouTubePlaylist) => {
    const existing = saved.find((p) => p.youtubeListId === item.id);
    if (existing) {
      go(href.playlist(existing.id));
      return;
    }
    if (busy) return;
    setBusy(item.id);
    try {
      const tracks = await playlistTracks(item.id);
      const playlist = createPlaylist(item.title, tracks, item.id);
      const more = tracks.length >= SAVE_LIMIT ? ` (first ${SAVE_LIMIT})` : "";
      toast(`Saved “${playlist.name}” · ${tracks.length} songs${more}`, {
        label: "Open",
        run: () => go(href.playlist(playlist.id)),
      });
    } catch {
      toast("Couldn’t load that playlist right now. Try again in a moment.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 pt-6 pb-10 sm:px-6">
      <h1 className="px-2 text-[34px] leading-none font-extrabold tracking-[-0.02em]">Find playlists</h1>
      <p className="mt-2 px-2 text-[15px] text-ink-2">Ready-made YouTube playlists. Save one to play it in your own playlists.</p>

      <form
        role="search"
        className="mt-4 px-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
      >
        <div className="relative">
          <MagnifyingGlassIcon size={18} weight="bold" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-2" />
          <input
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Search YouTube playlists"
            placeholder="Playlist name, artist or mood"
            className="h-11 w-full rounded-[12px] bg-ink/[0.07] pr-20 pl-10 text-[17px] placeholder:text-ink-2 focus-visible:bg-ink/10 focus-visible:outline-none"
          />
          <button
            type="submit"
            disabled={text.trim().length < 2}
            className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full bg-accent px-3.5 py-1.5 text-[14px] font-bold text-white disabled:opacity-40"
          >
            Search
          </button>
        </div>
      </form>

      {status === "idle" && (
        <div className="mt-6 px-2">
          <p className="text-[14px] font-bold text-ink-2">Popular searches</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setText(q);
                  submit(q);
                }}
                className="min-h-10 rounded-full bg-white px-4 text-[15px] font-semibold shadow-[0_2px_10px_rgb(0_0_0/0.05)] ring-1 ring-black/[0.05] active:scale-[0.98]"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {status === "loading" && (
        <section className="mt-6 overflow-hidden rounded-[26px] bg-white">
          <WaitingRows label="Finding playlists" />
        </section>
      )}

      {status === "failed" && (
        <section className="mt-6 overflow-hidden rounded-[26px] bg-white">
          <Trouble text={`Couldn’t search playlists for “${query}” right now. Check your connection, then try again.`} onRetry={() => setRun((n) => n + 1)} />
        </section>
      )}

      {status === "ready" && results.length === 0 && (
        <section className="mt-6 overflow-hidden rounded-[26px] bg-white">
          <Trouble text={`No playlists found for “${query}”. Try another name.`} />
        </section>
      )}

      {status === "ready" && results.length > 0 && (
        <section className="mt-6 overflow-hidden rounded-[26px] bg-white" aria-label="Playlist results">
          <ul>
            {results.map((item, i) => {
              const done = saved.find((p) => p.youtubeListId === item.id);
              const working = busy === item.id;
              return (
                <li key={item.id} className={i > 0 ? "border-t border-black/[0.06]" : ""}>
                  <div className="flex items-center gap-3.5 px-4 py-3">
                    {item.thumb ? (
                      <img
                        src={item.thumb}
                        alt=""
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = `${import.meta.env.BASE_URL}humsafar-logo-gradient.svg`;
                        }}
                        className="size-[64px] flex-none rounded-[12px] object-cover ring-1 ring-black/[0.06]"
                      />
                    ) : (
                      <img
                        src={`${import.meta.env.BASE_URL}humsafar-logo-gradient.svg`}
                        alt=""
                        className="size-[64px] flex-none rounded-[12px] object-cover ring-1 ring-black/[0.06]"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[16px] leading-snug font-bold">{item.title}</p>
                      <p className="mt-0.5 truncate text-[13.5px] text-ink-2">
                        {item.channel}
                        {item.count ? ` · ${item.count} songs` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void save(item)}
                      disabled={working}
                      aria-label={done ? `Open saved playlist ${item.title}` : `Save ${item.title}`}
                      className={
                        done
                          ? "flex min-h-10 flex-none items-center gap-1.5 rounded-full bg-ink/[0.07] px-3.5 text-[14px] font-bold text-ink"
                          : "flex min-h-10 flex-none items-center gap-1.5 rounded-full bg-accent px-3.5 text-[14px] font-bold text-white shadow-[0_6px_14px_rgb(250_45_72/0.3)] disabled:opacity-60"
                      }
                    >
                      {done ? <CheckIcon size={15} weight="bold" /> : working ? <MusicNotesIcon size={15} /> : <DownloadSimpleIcon size={15} weight="bold" />}
                      <span>{done ? "Saved" : working ? "Saving…" : "Save"}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {status !== "idle" && (
        <p className="mt-4 flex items-center gap-1.5 px-2 text-[13px] text-ink-2">
          <PlusIcon size={13} />
          <span>Saved playlists appear in Library → Playlists. Songs play like any other song here.</span>
        </p>
      )}
    </div>
  );
}
