import { CheckIcon, DownloadSimpleIcon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { go, href } from "../lib/route";
import { unpackPlaylist } from "../lib/share";
import { createPlaylist } from "../store/library";
import { toast } from "../store/ui";

/** Opens a playlist someone shared. Nothing is saved until the user chooses Save. */
export function SharedPlaylistView({ data }: { data: string }) {
  const shared = useMemo(() => unpackPlaylist(data), [data]);
  const [savedId, setSavedId] = useState<string | null>(null);

  if (!shared || shared.tracks.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[680px] px-4 pt-6 pb-10 sm:px-6">
        <div className="space-y-4 rounded-[20px] bg-white px-5 py-9 shadow-[0_2px_14px_rgb(0_0_0/0.06)]">
          <h1 className="text-[24px] font-bold">This playlist link doesn’t work</h1>
          <p className="max-w-[46ch] text-[17px] text-ink-2">Ask the person who shared it to send the link again.</p>
          <a href={href.home} className="inline-flex min-h-11 items-center rounded-[12px] bg-accent px-4 font-bold text-white">
            Browse stations
          </a>
        </div>
      </div>
    );
  }

  const save = () => {
    if (savedId) return;
    const playlist = createPlaylist(shared.name, shared.tracks);
    setSavedId(playlist.id);
    toast(`Saved “${playlist.name}” · ${shared.tracks.length} songs`, {
      label: "Open",
      run: () => go(href.playlist(playlist.id)),
    });
  };

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 pt-6 pb-10 sm:px-6">
      <p className="px-2 text-[14px] font-bold tracking-[0.1em] text-ink-2 uppercase">Shared playlist</p>
      <h1 className="mt-1 px-2 text-[34px] leading-tight font-extrabold tracking-[-0.02em]">{shared.name}</h1>
      <p className="mt-2 px-2 text-[15px] text-ink-2">{shared.tracks.length} songs</p>

      <div className="mt-4 px-2">
        <button
          type="button"
          onClick={save}
          disabled={savedId !== null}
          className={
            savedId
              ? "flex min-h-11 items-center gap-2 rounded-full bg-ink/[0.07] px-5 text-[15px] font-bold text-ink"
              : "flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-[15px] font-bold text-white shadow-[0_6px_14px_rgb(250_45_72/0.3)]"
          }
        >
          {savedId ? <CheckIcon size={17} weight="bold" /> : <DownloadSimpleIcon size={17} weight="bold" />}
          <span>{savedId ? "Saved to my playlists" : "Save to my playlists"}</span>
        </button>
      </div>

      <section className="mt-6 overflow-hidden rounded-[26px] bg-white" aria-label="Songs in this playlist">
        <ol>
          {shared.tracks.map((t, i) => (
            <li key={t.id} className={`flex items-baseline gap-3 px-4 py-3 ${i > 0 ? "border-t border-black/[0.06]" : ""}`}>
              <span className="w-6 flex-none text-right text-[13px] text-ink-2 tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15.5px] font-semibold">{t.title}</span>
                <span className="block truncate text-[13px] text-ink-2">{t.artist}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
