import {
  BooksIcon,
  ClockCounterClockwiseIcon,
  DownloadSimpleIcon,
  FolderOpenIcon,
  HeartIcon,
  HouseIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  RadioIcon,
  SquaresFourIcon,
  type Icon,
} from "@phosphor-icons/react";
import { PLAYLIST_COLORS, ALL_TAPES, type TapeColor } from "../data/tapes";
import { href, useRoute } from "../lib/route";
import { useLibrary } from "../store/library";
import { useLocal } from "../store/local";
import { useOffline } from "../store/offline";
import { openDialog } from "../store/ui";
import { cn } from "../utils/cn";

export function Logo({ className }: { className?: string }) {
  return (
    <a href={href.home} aria-label="HumSafar, home" className={cn("flex items-baseline gap-2 leading-none", className)}>
      <span className="font-syne font-black tracking-[-0.02em]">HumSafar</span>
    </a>
  );
}

function NavRow({
  to,
  icon: Glyph,
  label,
  current,
  tile,
}: {
  to: string;
  icon: Icon;
  label: string;
  current: boolean;
  tile?: string;
}) {
  return (
    <a
      href={to}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-[10px] px-2.5 text-[15.5px] font-medium transition-colors",
        current ? "bg-ink/8 font-semibold text-ink" : "text-ink hover:bg-ink/5",
      )}
    >
      {tile ? (
        <span className="grid size-7 flex-none place-items-center rounded-[7px] text-white" style={{ background: tile }}>
          <Glyph size={15} weight="fill" />
        </span>
      ) : (
        <Glyph size={21} weight={current ? "fill" : "regular"} className={cn("flex-none", current ? "text-accent" : "text-ink-2")} />
      )}
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </a>
  );
}

function Heading({ children }: { children: string }) {
  return <h2 className="mt-6 mb-2 px-2.5 text-[13px] font-bold tracking-[0.06em] text-ink-2 uppercase">{children}</h2>;
}

export function Rack({ openTape }: { openTape: string | null }) {
  const route = useRoute((s) => s.route);
  const playlists = useLibrary((s) => s.playlists);
  const liked = useLibrary((s) => s.liked.length);
  const recent = useLibrary((s) => s.recent.length);
  const local = useLocal((s) => s.tracks.length);
  const offline = useOffline((s) => s.ids.length);

  const name = route.name === "tape" ? route.id : null;
  const tapeRow = (t: { id: string; name: string; bg: string; deep: string }) => (
    <NavRow
      to={href.tape(t.id)}
      icon={RadioIcon}
      label={t.name}
      current={(openTape === t.id || name === t.id)}
      tile={`linear-gradient(145deg, ${t.bg}, ${t.deep})`}
    />
  );

  return (
    <nav aria-label="Music" className="rack border-r border-ink/8 bg-white/60 px-4 pt-5 pb-8 backdrop-blur-xl">
      <div className="px-2">
        <Logo className="text-[26px]" />
        <p className="mt-1.5 text-[13.5px] leading-snug text-ink-2">Bollywood, Islamic, English &amp; more.</p>
      </div>

      <ul className="mt-5 space-y-0.5">
        <li>
          <NavRow to={href.home} icon={HouseIcon} label="Listen Now" current={route.name === "home"} />
        </li>
        <li>
          <NavRow
            to={href.categories}
            icon={SquaresFourIcon}
            label="Browse"
            current={route.name === "categories" || route.name === "category"}
          />
        </li>
        <li>
          <NavRow
            to={href.searchtab}
            icon={MagnifyingGlassIcon}
            label="Search"
            current={route.name === "search" || route.name === "searchtab"}
          />
        </li>
        <li>
          <NavRow
            to={href.library}
            icon={BooksIcon}
            label="Library"
            current={["library", "liked", "recent", "playlist", "local", "offline"].includes(route.name)}
          />
        </li>
      </ul>

      <Heading>Library</Heading>
      <ul className="space-y-0.5">
        <li>
          <NavRow to={href.liked} icon={HeartIcon} label={`Liked Songs${liked ? ` · ${liked}` : ""}`} current={route.name === "liked"} />
        </li>
        <li>
          <NavRow
            to={href.recent}
            icon={ClockCounterClockwiseIcon}
            label={`Recently Played${recent ? ` · ${recent}` : ""}`}
            current={route.name === "recent"}
          />
        </li>
        <li>
          <NavRow to={href.local} icon={FolderOpenIcon} label={`On This Device${local ? ` · ${local}` : ""}`} current={route.name === "local"} />
        </li>
        <li>
          <NavRow
            to={href.offline}
            icon={DownloadSimpleIcon}
            label={`Offline Music${offline ? ` · ${offline}` : ""}`}
            current={route.name === "offline"}
          />
        </li>
      </ul>

      <div className="mt-6 flex items-center justify-between px-2.5">
        <h2 className="text-[13px] font-bold tracking-[0.06em] text-ink-2 uppercase">My Playlists</h2>
        <button
          type="button"
          onClick={() => openDialog({ kind: "new-playlist", tracks: [] })}
          aria-label="New playlist"
          className="grid size-8 place-items-center rounded-full bg-ink/8 hover:bg-ink/14"
        >
          <PlusIcon size={15} weight="bold" />
        </button>
      </div>
      <ul className="mt-2 space-y-0.5">
        {playlists.length === 0 ? (
          <li className="px-2.5 text-[14px] leading-snug text-ink-2">Playlists you make will show up here.</li>
        ) : (
          playlists.map((p) => {
            const c: TapeColor = PLAYLIST_COLORS[p.color % PLAYLIST_COLORS.length];
            return (
              <li key={p.id}>
                <NavRow
                  to={href.playlist(p.id)}
                  icon={HeartIcon}
                  label={p.name}
                  current={route.name === "playlist" && route.id === p.id}
                  tile={`linear-gradient(145deg, ${c.bg}, ${c.deep})`}
                />
              </li>
            );
          })
        )}
      </ul>

      <Heading>Stations &amp; Playlists</Heading>
      <ul className="space-y-0.5">
        {ALL_TAPES.map((t) => (
          <li key={t.id}>{tapeRow(t)}</li>
        ))}
      </ul>
    </nav>
  );
}
