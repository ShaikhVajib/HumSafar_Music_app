import { create } from "zustand";
import { deleteOffline, downloadTrack, listOffline } from "../lib/offline";
import type { Track } from "../types";
import { toast } from "./ui";

interface OfflineState {
  /** Original track ids saved on this device, most recent first */
  ids: string[];
  /** Download in progress per track id: 0 to 1 when known */
  busy: Record<string, number>;
  refresh: () => Promise<void>;
  download: (track: Track) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export const useOffline = create<OfflineState>((set, get) => ({
  ids: [],
  busy: {},
  refresh: async () => {
    const list = await listOffline().catch(() => []);
    set({ ids: list.map((r) => r.id) });
  },
  download: async (track) => {
    if (get().ids.includes(track.id) || get().busy[track.id] !== undefined) return;
    set((s) => ({ busy: { ...s.busy, [track.id]: 0 } }));
    try {
      await downloadTrack(track, (p) =>
        set((s) => ({ busy: { ...s.busy, [track.id]: p } })),
      );
      set((s) => {
        const busy = { ...s.busy };
        delete busy[track.id];
        return { busy, ids: [track.id, ...s.ids.filter((x) => x !== track.id)] };
      });
      toast("Saved for offline listening");
    } catch {
      set((s) => {
        const busy = { ...s.busy };
        delete busy[track.id];
        return { busy };
      });
      toast("Could not download this song for offline");
    }
  },
  remove: async (id) => {
    await deleteOffline(id).catch(() => undefined);
    set((s) => ({ ids: s.ids.filter((x) => x !== id) }));
    toast("Removed from offline music");
  },
}));

/** Remembers which songs are saved, so rows can show their state at a glance */
void useOffline.getState().refresh();

export function useIsOffline(id: string) {
  return useOffline((s) => s.ids.includes(id));
}

/** Download progress for a track, or undefined when it is not downloading */
export function useDownloadProgress(id: string) {
  return useOffline((s) => s.busy[id]);
}
