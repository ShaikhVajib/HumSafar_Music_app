import { create } from "zustand";
import { read, write } from "../lib/storage";

export type ThemeChoice = "light" | "dark" | "system";

interface PrefsState {
  /** Categories the user has hidden from the categories list */
  hidden: string[];
  /** Child panels the user has hidden, by category */
  hiddenPanels: Record<string, string[]>;
  /** Show the actual music video on the Now Playing page (off = ad-free audio only) */
  showMusicVideo: boolean;
  /** Internal: the one-time move to the ad-free audio default has been applied */
  videoPrefMigrated?: boolean;
  /** Stations the user pinned to the front of Stations & Playlists, best first */
  pinnedStations: string[];
  /** Light, dark, or follow the device setting */
  theme: ThemeChoice;
}

const KEY = "dono.prefs.v2";
// Carry the category choices over from the old key; "Show music video" starts
// on (videos play on the Now Playing page) unless the user switches it off.
const legacy = read<Partial<PrefsState>>("dono.prefs", {});
const saved = read<Partial<PrefsState>>(KEY, {});

/** Players saved by older versions carry "video on" even when it was never
 *  chosen (it was the old default). Migrate those once to ad-free audio;
 *  once migrated, the Settings toggle is honoured and sticks. */
const migratedVideoPref = Boolean(saved.videoPrefMigrated ?? legacy.videoPrefMigrated);

export const usePrefs = create<PrefsState>(() => ({
  hidden: saved.hidden ?? legacy.hidden ?? [],
  hiddenPanels: saved.hiddenPanels ?? legacy.hiddenPanels ?? {},
  showMusicVideo: migratedVideoPref ? (saved.showMusicVideo ?? legacy.showMusicVideo ?? false) : false,
  videoPrefMigrated: true,
  pinnedStations: saved.pinnedStations ?? ["charts"],
  theme:
    saved.theme === "light" || saved.theme === "dark" || saved.theme === "system"
      ? saved.theme
      : "system",
}));

usePrefs.subscribe((s) => write(KEY, s));

export function setShowMusicVideo(on: boolean) {
  usePrefs.setState({ showMusicVideo: on });
}

export function setTheme(theme: ThemeChoice) {
  usePrefs.setState({ theme });
}

export function togglePinStation(id: string) {
  usePrefs.setState((s) => ({
    pinnedStations: s.pinnedStations.includes(id)
      ? s.pinnedStations.filter((x) => x !== id)
      : [id, ...s.pinnedStations],
  }));
}

export function toggleCategory(id: string) {
  usePrefs.setState((s) => ({
    hidden: s.hidden.includes(id) ? s.hidden.filter((c) => c !== id) : [...s.hidden, id],
  }));
}

export function togglePanel(categoryId: string, panelId: string) {
  usePrefs.setState((s) => {
    const hidden = s.hiddenPanels[categoryId] ?? [];
    const next = hidden.includes(panelId) ? hidden.filter((p) => p !== panelId) : [...hidden, panelId];
    return { hiddenPanels: { ...s.hiddenPanels, [categoryId]: next } };
  });
}


/** The child panels of a category that are still switched on */
export function visiblePanels<T extends { id: string }>(panels: T[], categoryId: string): T[] {
  const hidden = usePrefs.getState().hiddenPanels[categoryId] ?? [];
  return panels.filter((p) => !hidden.includes(p.id));
}
