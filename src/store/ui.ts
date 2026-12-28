import { create } from "zustand";
import type { Track } from "../types";

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

export interface MenuRequest {
  track: Track;
  /** Set when the menu was opened from inside one of the user's playlists */
  playlistId?: string;
  /** Set when the menu was opened from the queue */
  queueKey?: string;
  anchor: HTMLElement;
}

export type Dialog =
  | { kind: "new-playlist"; tracks: Track[]; suggestedName?: string }
  | { kind: "rename-playlist"; id: string };

interface UiState {
  toasts: Toast[];
  menu: MenuRequest | null;
  dialog: Dialog | null;
  /** On small screens the deck is a sheet that opens over the page */
  deckOpen: boolean;
  deckTab: "next" | "lyrics";
}

export const useUi = create<UiState>(() => ({
  toasts: [],
  menu: null,
  dialog: null,
  deckOpen: false,
  deckTab: "next",
}));

let nextToast = 1;

export function toast(text: string, action?: Toast["action"]) {
  const id = nextToast++;
  useUi.setState((s) => ({ toasts: [...s.toasts.filter((t) => t.text !== text).slice(-1), { id, text, action }] }));
  window.setTimeout(() => dismissToast(id), action ? 7000 : 4200);
}

export function dismissToast(id: number) {
  useUi.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
}

export const openMenu = (menu: MenuRequest) => useUi.setState({ menu });
export const closeMenu = () => useUi.setState({ menu: null });
export const openDialog = (dialog: Dialog) => useUi.setState({ dialog, menu: null });
export const closeDialog = () => useUi.setState({ dialog: null });

/** Opening the sheet adds a history entry, so the phone's back button closes it */
export function openDeck() {
  if (useUi.getState().deckOpen) return;
  window.history.pushState({ deck: true }, "");
  useUi.setState({ deckOpen: true });
}

export function closeDeck() {
  if (!useUi.getState().deckOpen) return;
  // Close right away, whatever the history looks like; the sheet's history
  // entry (if any) just loses its marker so Back behaves normally afterwards.
  useUi.setState({ deckOpen: false });
  if ((window.history.state as { deck?: boolean } | null)?.deck) {
    window.history.replaceState(null, "");
  }
}

window.addEventListener("popstate", () => useUi.setState({ deckOpen: false, menu: null }));
