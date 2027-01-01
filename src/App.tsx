import { useEffect, useRef } from "react";
import { CategoriesView } from "./components/CategoriesView";
import { CategoryView } from "./components/CategoryView";
import { Deck, watchFullScreen } from "./components/Deck";
import { Dialogs, Toasts } from "./components/Dialogs";
import { LikedView, PlaylistView, RecentView } from "./components/ListView";
import { LocalView } from "./components/LocalView";
import { HomeView } from "./components/HomeView";
import { HitsByView } from "./components/HitsByView";
import { LibraryView } from "./components/LibraryView";
import { Rack } from "./components/Rack";
import { SearchTabView } from "./components/SearchTabView";
import { TabBar } from "./components/TabBar";
import { SearchView } from "./components/SearchView";
import { FindPlaylistsView } from "./components/FindPlaylistsView";
import { SharedPlaylistView } from "./components/SharedPlaylistView";
import { SettingsView } from "./components/SettingsView";
import { TapeView } from "./components/TapeView";
import { SEARCH_FIELD, TopBar } from "./components/TopBar";
import { TrackMenu } from "./components/TrackMenu";
import { SplashScreen } from "./components/SplashScreen";
import { UpdateNotice } from "./components/UpdateNotice";
import { OfflineScreen } from "./components/OfflineScreen";
import { findHitsPerson } from "./data/hitsby";
import { ALL_TAPES, EVERY_TRACK, TAPES } from "./data/tapes";
import { useRoute } from "./lib/route";
import { video } from "./lib/youtube-player";
import { toggleLike } from "./store/library";
import { next, previous, seek, toggle, toggleMute, useCurrentTrack, usePlayer, useProgress } from "./store/player";
import { closeMenu, useUi } from "./store/ui";
import { usePrefs } from "./store/prefs";

/** Loads YouTube's player once the page has settled, so the first song starts quickly */
function usePlayerWarmup() {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const { queue, index } = usePlayer.getState();
      const waiting = queue[index]?.track;
      const resume = waiting?.source === "youtube" ? waiting.sourceId : null;
      video.prepare(resume ?? EVERY_TRACK[0].sourceId, resume ? useProgress.getState().position : 0);
    }, 900);
    return () => window.clearTimeout(timer);
  }, []);
}

/** Applies the saved Light/Dark/System choice to the document root */
function useTheme() {
  const theme = usePrefs((s) => s.theme);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.style.background = "";
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", dark ? "#000000" : "#f2f2f7");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const at = e.target as HTMLElement;
      const { menu, dialog } = useUi.getState();
      if (menu || dialog || at.closest("input:not([type=range]), textarea, select")) return;

      const { queue, index } = usePlayer.getState();
      const { position } = useProgress.getState();
      switch (e.key) {
        case "/":
          document.getElementById(SEARCH_FIELD)?.focus();
          break;
        case " ":
          // Space already presses whichever button has focus
          if (at.closest("button, a")) return;
          toggle();
          break;
        case "ArrowLeft":
        case "ArrowRight":
          if (at.closest("input")) return;
          seek(position + (e.key === "ArrowLeft" ? -10 : 10));
          break;
        case "n":
          next();
          break;
        case "p":
          previous();
          break;
        case "m":
          toggleMute();
          break;
        case "f":
          if (document.fullscreenElement) void document.exitFullscreen();
          else watchFullScreen();
          break;
        case "l":
          if (queue[index]) toggleLike(queue[index].track);
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export default function App() {
  const route = useRoute((s) => s.route);
  const page = useRef<HTMLDivElement>(null);
  const track = useCurrentTrack();
  const playing = usePlayer((s) => s.status === "playing");
  const deckOpen = useUi((s) => s.deckOpen);
  const tape = route.name === "tape" ? (ALL_TAPES.find((t) => t.id === route.id) ?? TAPES[0]) : null;
  const hitsPerson = route.name === "hitsby" ? findHitsPerson(route.id, usePrefs.getState().customHits) : undefined;

  usePlayerWarmup();
  useShortcuts();
  useTheme();

  // New page, start at the top. Typing in search stays put.
  const place = route.name === "search" ? "search" : JSON.stringify(route);
  useEffect(() => {
    page.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [place]);

  useEffect(closeMenu, [route]);

  // While the single music page is open, the main page behind it stays put:
  // no scrolling the page underneath the white sheet.
  useEffect(() => {
    if (!deckOpen) return;
    const prevHtml = document.documentElement.style.overflow;
    const prevBody = document.body.style.overflow;
    const pageEl = page.current;
    const prevPage = pageEl?.style.overflow ?? "";
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    if (pageEl) pageEl.style.overflow = "hidden";
    // Some mobile browsers still drag-scroll overflow:hidden pages by touch
    const stopTouchScroll = (e: TouchEvent) => {
      if (!(e.target as HTMLElement | null)?.closest(".deck")) e.preventDefault();
    };
    document.addEventListener("touchmove", stopTouchScroll, { passive: false });
    return () => {
      document.documentElement.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
      if (pageEl) pageEl.style.overflow = prevPage;
      document.removeEventListener("touchmove", stopTouchScroll);
    };
  }, [deckOpen]);

  useEffect(() => {
    document.title = track && playing ? `${track.title} by ${track.artist}` : "HumSafar: Bollywood, Islamic and English music player";
  }, [track, playing]);

  return (
    <>
      <div className="frame" data-deck={Boolean(track)}>
        <main className="contents" inert={deckOpen}>
          <Rack openTape={tape?.id ?? null} />
          <div className="maincol">
            <TopBar />
            <div ref={page} className="page">
              {route.name === "home" && <HomeView />}
              {tape && <TapeView key={tape.id} tape={tape} />}
              {hitsPerson && <HitsByView key={hitsPerson.id} person={hitsPerson} />}
              {route.name === "categories" && <CategoriesView />}
              {route.name === "category" && (
                <CategoryView
                  key={`${route.id}:${route.panel ?? ""}:${route.sub ?? ""}`}
                  id={route.id}
                  panel={route.panel}
                  sub={route.sub}
                />
              )}
              {route.name === "local" && <LocalView />}
              {route.name === "search" && <SearchView query={route.query} />}
              {route.name === "searchtab" && <SearchTabView />}
              {route.name === "findplaylists" && <FindPlaylistsView query={route.query} />}
              {route.name === "shared" && <SharedPlaylistView data={route.data} />}
              {route.name === "library" && <LibraryView />}
              {route.name === "liked" && <LikedView />}
              {route.name === "recent" && <RecentView />}
              {route.name === "playlist" && <PlaylistView id={route.id} />}
              {route.name === "settings" && <SettingsView />}
            </div>
          </div>
        </main>
        <TabBar />
        <Deck />
        <UpdateNotice />
      </div>
      <TrackMenu />
      <Toasts />
      <OfflineScreen />
      <Dialogs />
      <SplashScreen />
    </>
  );
}
