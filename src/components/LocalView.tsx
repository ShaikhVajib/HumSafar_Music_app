import { FolderOpenIcon, PlayIcon, ShuffleIcon, TrashIcon } from "@phosphor-icons/react";
import { PLAIN_COLOR } from "../data/tapes";
import { songCount } from "../lib/format";
import { playFrom, playShuffled, toggle, useCurrentTrack } from "../store/player";
import { useLocal } from "../store/local";
import { HeadButton, TapeHead } from "./TapeView";
import { TrackRow } from "./TrackRow";

/** Opens the device's own picker, either for a whole folder or for single files */
function pick(folder: boolean, add: (files: File[]) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  if (folder) {
    input.setAttribute("webkitdirectory", "");
    input.setAttribute("directory", "");
  }
  input.addEventListener("change", () => {
    const files = input.files ? Array.from(input.files) : [];
    if (files.length) add(files);
  });
  input.click();
}

export function LocalView() {
  const tracks = useLocal((s) => s.tracks);
  const folder = useLocal((s) => s.folder);
  const add = useLocal((s) => s.add);
  const clear = useLocal((s) => s.clear);
  const current = useCurrentTrack();

  return (
    <article className="jcard">
      <TapeHead
        color={PLAIN_COLOR}
        name="On This Device"
        blurb="Load a folder from this phone or computer and play the songs inside it. Nothing is uploaded anywhere."
        art={tracks[0]?.art}
        playing={false}
      >
        <HeadButton color={PLAIN_COLOR} solid onClick={() => pick(true, add)}>
          <FolderOpenIcon size={17} weight="bold" />
          <span>Load a folder</span>
        </HeadButton>
        {tracks.length > 0 && (
          <>
            <HeadButton color={PLAIN_COLOR} onClick={() => playFrom(tracks, 0)}>
              <PlayIcon size={17} weight="fill" />
              <span>Play all</span>
            </HeadButton>
            <HeadButton color={PLAIN_COLOR} onClick={() => playShuffled(tracks)}>
              <ShuffleIcon size={17} weight="bold" />
              <span>Shuffle</span>
            </HeadButton>
            <HeadButton color={PLAIN_COLOR} onClick={clear}>
              <TrashIcon size={17} weight="bold" />
              <span>Clear</span>
            </HeadButton>
          </>
        )}
      </TapeHead>

      {tracks.length === 0 ? (
        <div className="space-y-4 px-4 py-9 @min-[640px]:px-8">
          <div>
            <h2 className="text-[22px] font-bold">No songs loaded from this device</h2>
            <p className="mt-1 max-w-[52ch] text-[17px] text-ink-2">
              Choose a folder and every song inside it is added to the player. The songs stay where they are, and they are
              available until you close or reload the page.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => pick(true, add)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-bold text-white hover:bg-accent-deep"
            >
              <FolderOpenIcon size={17} weight="bold" />
              <span>Load a folder</span>
            </button>
            <button
              type="button"
              onClick={() => pick(false, add)}
              className="inline-flex min-h-11 items-center rounded-full bg-white px-4 font-bold shadow-[0_2px_10px_rgb(0_0_0/0.08)] ring-1 ring-ink/10 hover:bg-ink/5"
            >
              Choose files
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex min-h-[68px] items-center justify-between gap-4 px-4 pt-1 pb-3 @min-[640px]:px-4">
            <div className="leading-tight">
              <h2 className="text-[20px] font-bold">{folder || "Songs on this device"}</h2>
              <p className="text-[15px] text-ink-2">{songCount(tracks)}</p>
            </div>
            <button
              type="button"
              onClick={() => pick(true, add)}
              className="flex min-h-11 items-center gap-1.5 rounded-[4px] px-3 text-[15px] font-bold hover:bg-ink/8"
            >
              <FolderOpenIcon size={15} weight="bold" />
              <span className="pt-0.5">Add another folder</span>
            </button>
          </div>
          <div className="mx-4 mb-6 overflow-hidden rounded-[20px] bg-paper shadow-[0_2px_14px_rgb(0_0_0/0.06)] md:mx-6">
          <ol>
            {tracks.map((t, i) => (
              <TrackRow key={t.id} track={t} onPlay={() => (current?.id === t.id ? toggle() : playFrom(tracks, i))} />
            ))}
          </ol>
          </div>
        </>
      )}
    </article>
  );
}
