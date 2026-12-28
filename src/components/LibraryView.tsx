import {
  CaretRightIcon,
  ClockCounterClockwiseIcon,
  DownloadSimpleIcon,
  FolderOpenIcon,
  HeartIcon,
  PlusIcon,
  type Icon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { href } from "../lib/route";
import { useLibrary } from "../store/library";
import { useLocal } from "../store/local";
import { useOffline } from "../store/offline";
import { openDialog } from "../store/ui";
import { cn } from "../utils/cn";

function Row({
  to,
  icon: Glyph,
  label,
  count,
  onClick,
  last,
}: {
  to?: string;
  icon: Icon;
  label: string;
  count?: number;
  onClick?: () => void;
  last?: boolean;
}) {
  const inner = (
    <>
      <Glyph size={24} className="flex-none text-ink" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16.5px]">{label}</span>
        {count !== undefined && (
          <span className="mt-0.5 block text-[13.5px] text-ink-2">
            {count === 1 ? "1 song" : `${count} songs`}
          </span>
        )}
      </span>
      <CaretRightIcon size={19} className="flex-none text-ink-2/50" />
    </>
  );
  const cls = "flex w-full items-center gap-4 px-5 py-[13px] text-left active:bg-ink/[0.04]";
  return (
    <li>
      {to ? (
        <a href={to} className={cls}>
          {inner}
        </a>
      ) : (
        <button type="button" onClick={onClick} className={cls}>
          {inner}
        </button>
      )}
      {!last && <div className="mr-5 ml-[60px] h-px bg-black/[0.06]" aria-hidden="true" />}
    </li>
  );
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mt-7 first:mt-6">
      {title && <h2 className="px-2 text-[16px] font-bold text-ink">{title}</h2>}
      <div className={cn("overflow-hidden rounded-[26px] bg-white", title && "mt-2.5")}>
        <ul>{children}</ul>
      </div>
    </section>
  );
}

export function LibraryView() {
  const playlists = useLibrary((s) => s.playlists);
  const liked = useLibrary((s) => s.liked.length);
  const recent = useLibrary((s) => s.recent.length);
  const local = useLocal((s) => s.tracks.length);
  const offline = useOffline((s) => s.ids.length);

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 pt-6 pb-10 sm:px-6">
      <div className="flex items-end justify-between gap-3 px-1 md:px-0">
        <h1 className="text-[34px] leading-none font-extrabold tracking-[-0.02em]">Library</h1>
        <button
          type="button"
          onClick={() => openDialog({ kind: "new-playlist", tracks: [] })}
          aria-label="New playlist"
          className="grid size-10 place-items-center rounded-full bg-ink text-paper shadow-[0_4px_14px_rgb(0_0_0/0.2)] hover:bg-ink/85"
        >
          <PlusIcon size={19} weight="bold" />
        </button>
      </div>

      <Group>
          <Row to={href.liked} icon={HeartIcon} label="Liked Songs" count={liked} />
          <Row
            to={href.recent}
            icon={ClockCounterClockwiseIcon}
            label="Recently Played"
            count={recent}
          />
          <Row to={href.offline} icon={DownloadSimpleIcon} label="Offline Music" count={offline} />
          <Row to={href.local} icon={FolderOpenIcon} label="On This Device" count={local} last />
      </Group>

      <Group title="Playlists">
        {playlists.length === 0 ? (
          <li className="px-5 py-5">
            <p className="text-[16px] text-ink-2">Playlists you make will live here.</p>
            <button
              type="button"
              onClick={() => openDialog({ kind: "new-playlist", tracks: [] })}
              className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-[15px] font-bold text-white hover:bg-accent-deep"
            >
              <PlusIcon size={15} weight="bold" />
              <span>New Playlist</span>
            </button>
          </li>
        ) : (
          playlists.map((p, index) => (
            <Row
              key={p.id}
              to={href.playlist(p.id)}
              icon={HeartIcon}
              label={p.name}
              count={p.tracks.length}
              last={index === playlists.length - 1}
            />
          ))
        )}
      </Group>

      <p className={cn("px-1 pt-5 text-[13.5px] text-ink-2")}>
        Liked songs, recent plays and playlists are kept on this device.
      </p>
    </div>
  );
}
