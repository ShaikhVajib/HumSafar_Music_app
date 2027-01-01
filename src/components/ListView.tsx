import { PencilSimpleIcon, PlayIcon, ShareNetworkIcon, ShuffleIcon, TrashIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { PLAIN_COLOR, PLAYLIST_COLORS, type TapeColor } from "../data/tapes";
import { songCount } from "../lib/format";
import { go, href } from "../lib/route";
import { packPlaylist } from "../lib/share";
import { clearRecent, deletePlaylist, useLibrary } from "../store/library";
import { playFrom, playShuffled, toggle, useCurrentTrack, usePlayer } from "../store/player";
import { openDialog, toast } from "../store/ui";
import type { Playlist, Track } from "../types";
import { HeadButton, TapeHead } from "./TapeView";
import { TrackRow } from "./TrackRow";

interface Props {
  color: TapeColor;
  name: string;
  tracks: Track[];
  empty: { title: string; text: string };
  playlistId?: string;
  extra?: ReactNode;
}

function List({ color, name, tracks, empty, playlistId, extra }: Props) {
  const current = useCurrentTrack();
  const running = usePlayer((s) => s.status === "playing");
  const here = Boolean(current && tracks.some((t) => t.id === current.id));

  return (
    <article className="jcard">
      <TapeHead
        color={color}
        name={name}
        blurb={tracks.length ? songCount(tracks) : "Empty"}
        art={tracks[0]?.art}
        playing={here ? (running ? "running" : "paused") : false}
      >
        {tracks.length > 0 && (
          <>
            <HeadButton color={color} solid onClick={() => playFrom(tracks, 0)}>
              <PlayIcon size={17} weight="fill" />
              <span>Play</span>
            </HeadButton>
            <HeadButton color={color} onClick={() => playShuffled(tracks)}>
              <ShuffleIcon size={17} weight="bold" />
              <span>Shuffle</span>
            </HeadButton>
          </>
        )}
        {extra}
      </TapeHead>
      {tracks.length ? (
        <div className="mx-4 mb-6 overflow-hidden rounded-[20px] bg-paper shadow-[0_2px_14px_rgb(0_0_0/0.06)] md:mx-6">
        <ol>
          {tracks.map((t, i) => (
            <TrackRow
              key={t.id}
              track={t}
              playlistId={playlistId}
              onPlay={() => (current?.id === t.id ? toggle() : playFrom(tracks, i))}
            />
          ))}
        </ol>
        </div>
      ) : (
        <div className="space-y-4 px-4 py-9 @min-[640px]:px-8">
          <div>
            <h2 className="text-[22px] font-bold">{empty.title}</h2>
            <p className="mt-1 max-w-[46ch] text-[17px] text-ink-2">{empty.text}</p>
          </div>
          <a href={href.tape("drive")} className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-bold text-white hover:bg-accent-deep">
            Browse stations
          </a>
        </div>
      )}
    </article>
  );
}

export function LikedView() {
  const liked = useLibrary((s) => s.liked);
  return (
    <List
      color={{ bg: "#c81e4a", fg: "#ffffff", deep: "#861031" }}
      name="Liked Songs"
      tracks={liked}
      empty={{ title: "No liked songs yet", text: "Tap the heart on a song and it’s saved here, on this device." }}
    />
  );
}

export function RecentView() {
  const recent = useLibrary((s) => s.recent);
  return (
    <List
      color={PLAIN_COLOR}
      name="Recently Played"
      tracks={recent}
      empty={{ title: "Nothing played yet", text: "Your last 60 songs and stations show up here." }}
      extra={
        recent.length > 0 && (
          <HeadButton color={PLAIN_COLOR} onClick={clearRecent}>
            <TrashIcon size={17} weight="bold" />
            <span>Clear</span>
          </HeadButton>
        )
      }
    />
  );
}

async function sharePlaylist(playlist: Playlist) {
  const { data, shared, skipped } = packPlaylist(playlist);
  if (shared === 0) {
    toast("Only YouTube songs can be shared, and this playlist has none.");
    return;
  }
  const url = `${window.location.origin}${window.location.pathname}${href.shared(data)}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: playlist.name, text: `${playlist.name} · ${shared} songs on HumSafar`, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast(`Link copied. ${skipped ? `${skipped} non-YouTube songs were left out.` : "Send it to your friends."}`);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return;
    toast("Couldn’t share this playlist right now. Try again.");
  }
}

export function PlaylistView({ id }: { id: string }) {
  const playlist = useLibrary((s) => s.playlists.find((p) => p.id === id));
  if (!playlist) {
    return (
      <div className="space-y-4 rounded-[20px] bg-paper px-5 py-9 shadow-[0_2px_14px_rgb(0_0_0/0.06)]">
        <h1 className="text-[24px] font-bold">This playlist isn’t on this device</h1>
        <p className="max-w-[46ch] text-[17px] text-ink-2">
          Playlists are saved in the browser you made them in. It may also have been deleted.
        </p>
        <a href={href.home} className="inline-flex min-h-11 items-center rounded-[4px] bg-ink px-4 pt-0.5 font-bold text-paper">
          Browse stations
        </a>
      </div>
    );
  }
  const color = PLAYLIST_COLORS[playlist.color % PLAYLIST_COLORS.length];
  return (
    <List
      color={color}
      name={playlist.name}
      tracks={playlist.tracks}
      playlistId={playlist.id}
      empty={{ title: "Ready for songs", text: "Open the menu on any song and choose this playlist to add it." }}
      extra={
        <>
          <HeadButton color={color} onClick={() => void sharePlaylist(playlist)}>
            <ShareNetworkIcon size={17} weight="bold" />
            <span>Share</span>
          </HeadButton>
          <HeadButton color={color} onClick={() => openDialog({ kind: "rename-playlist", id })}>
            <PencilSimpleIcon size={17} weight="bold" />
            <span>Rename</span>
          </HeadButton>
          <HeadButton
            color={color}
            onClick={() => {
              deletePlaylist(id);
              go(href.home, true);
            }}
          >
            <TrashIcon size={17} weight="bold" />
            <span>Delete</span>
          </HeadButton>
        </>
      }
    />
  );
}
