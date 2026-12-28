import {
  ArrowDownIcon,
  ArrowLineDownIcon,
  ArrowSquareOutIcon,
  ArrowUpIcon,
  DownloadSimpleIcon,
  HeartIcon,
  PlusIcon,
  QueueIcon,
  TrashIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { SOURCE_NAME } from "../lib/format";
import { addToPlaylist, moveInPlaylist, removeFromPlaylist, toggleLike, useIsLiked, useLibrary } from "../store/library";
import { canDownload } from "../lib/offline";
import { useIsOffline, useOffline } from "../store/offline";
import { enqueue, playNext, removeFromQueue } from "../store/player";
import { closeMenu, openDialog, useUi, type MenuRequest } from "../store/ui";
import { PLAYLIST_COLORS } from "../data/tapes";

function Item({ icon: Glyph, label, onPick }: { icon: Icon; label: string; onPick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        onPick();
        closeMenu();
      }}
      className="mx-1.5 flex min-h-11 w-[calc(100%-12px)] items-center gap-3 rounded-[12px] px-3 text-left text-[16px] hover:bg-ink/6 focus-visible:bg-ink/6 focus-visible:outline-none"
    >
      <Glyph size={18} weight="bold" className="-mt-0.5 flex-none text-ink-2" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function Menu({ request }: { request: MenuRequest }) {
  const { track, playlistId, queueKey, anchor } = request;
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const liked = useIsLiked(track.id);
  const savedOffline = useIsOffline(track.id);
  const downloadOffline = useOffline((s) => s.download);
  const removeOffline = useOffline((s) => s.remove);
  const playlists = useLibrary((s) => s.playlists);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const a = anchor.getBoundingClientRect();
    const { width, height } = el.getBoundingClientRect();
    const below = a.bottom + 4;
    setAt({
      left: Math.max(8, Math.min(a.right - width, window.innerWidth - width - 8)),
      top: below + height <= window.innerHeight - 8 ? below : Math.max(8, a.top - height - 4),
    });
  }, [anchor]);

  // Focus has to wait until the menu is placed: hidden elements can't take it
  const placed = at !== null;
  useEffect(() => {
    if (placed) box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
  }, [placed]);

  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) closeMenu();
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("resize", closeMenu);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("resize", closeMenu);
      if (anchor.isConnected && !document.querySelector("dialog[open]")) anchor.focus();
    };
  }, [anchor]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...(box.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const here = items.indexOf(document.activeElement as HTMLElement);
    items[(here + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  };

  return (
    <div
      ref={box}
      role="menu"
      aria-label={`Options for ${track.title}`}
      onKeyDown={onKey}
      className="pop fixed z-60 max-h-[calc(100dvh-16px)] w-[276px] overflow-y-auto rounded-[20px] bg-white/95 py-2 text-ink shadow-[0_18px_50px_rgb(0_0_0/0.3)] backdrop-blur-xl"
      style={{ left: at?.left ?? 0, top: at?.top ?? 0, visibility: at ? "visible" : "hidden" }}
    >
      {!queueKey && (
        <>
          <Item icon={ArrowLineDownIcon} label="Play next" onPick={() => playNext(track)} />
          <Item icon={QueueIcon} label="Add to queue" onPick={() => enqueue(track)} />
        </>
      )}
      <Item icon={HeartIcon} label={liked ? "Remove from liked songs" : "Like"} onPick={() => toggleLike(track)} />
      {canDownload(track) && (
        <Item
          icon={DownloadSimpleIcon}
          label={savedOffline ? "Remove offline download" : "Download for offline"}
          onPick={() => (savedOffline ? void removeOffline(track.id) : void downloadOffline(track))}
        />
      )}

      <p className="mt-1.5 border-t border-rule px-4 pt-3 pb-1 text-[14.5px] text-ink-2">Add to playlist</p>
      {playlists
        .filter((p) => p.id !== playlistId)
        .map((p) => (
          <button
            key={p.id}
            type="button"
            role="menuitem"
            onClick={() => {
              addToPlaylist(p.id, track);
              closeMenu();
            }}
            className="mx-1.5 flex min-h-11 w-[calc(100%-12px)] items-center gap-3 rounded-[12px] px-3 text-left text-[16px] hover:bg-ink/6 focus-visible:bg-ink/6 focus-visible:outline-none"
          >
            <span
              className="-mt-0.5 h-3.5 w-[18px] flex-none rounded-[4px]"
              style={{ background: PLAYLIST_COLORS[p.color % PLAYLIST_COLORS.length].bg }}
            />
            <span className="truncate">{p.name}</span>
          </button>
        ))}
      <Item icon={PlusIcon} label="New playlist" onPick={() => openDialog({ kind: "new-playlist", tracks: [track] })} />

      {(playlistId || queueKey || track.link) && <div className="mt-1.5 border-t border-rule pt-1.5" />}
      {playlistId && (
        <>
          <Item icon={ArrowUpIcon} label="Move up" onPick={() => moveInPlaylist(playlistId, track.id, -1)} />
          <Item icon={ArrowDownIcon} label="Move down" onPick={() => moveInPlaylist(playlistId, track.id, 1)} />
          <Item icon={TrashIcon} label="Remove from this playlist" onPick={() => removeFromPlaylist(playlistId, track.id)} />
        </>
      )}
      {queueKey && <Item icon={TrashIcon} label="Remove from queue" onPick={() => removeFromQueue(queueKey)} />}
      {track.link && (
        <Item
          icon={ArrowSquareOutIcon}
          label={track.source === "radio" ? "Open station website" : `Open on ${SOURCE_NAME[track.source]}`}
          onPick={() => window.open(track.link, "_blank", "noopener")}
        />
      )}
    </div>
  );
}

export function TrackMenu() {
  const menu = useUi((s) => s.menu);
  return menu ? <Menu key={menu.track.id + (menu.queueKey ?? "")} request={menu} /> : null;
}
