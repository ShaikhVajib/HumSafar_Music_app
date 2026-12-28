import { create } from "zustand";
import type { Track } from "../types";
import { toast } from "./ui";

interface LocalState {
  tracks: Track[];
  /** Name of the folder that was picked, shown in the heading */
  folder: string;
  add(files: File[]): void;
  clear(): void;
}

const AUDIO = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|weba|webm)$/i;

function titleOf(name: string): string {
  return name.replace(/\.[^.]+$/, "").replace(/_/g, " ").trim() || name;
}

export const useLocal = create<LocalState>(() => ({
  tracks: [],
  folder: "",
  add(files: File[]) {
    const music = files.filter((f) => AUDIO.test(f.name) || f.type.startsWith("audio/"));
    if (!music.length) {
      toast("No songs found in that folder");
      return;
    }
    const folder = music[0].webkitRelativePath?.split("/")[0] ?? "";
    const made: Track[] = [];
    for (const file of music) {
      const url = URL.createObjectURL(file);
      const track: Track = {
        id: `local:${file.name}:${file.size}:${file.lastModified}`,
        source: "local",
        sourceId: `${file.name}:${file.lastModified}`,
        title: titleOf(file.name),
        artist: "On this device",
        film: file.webkitRelativePath?.split("/").slice(0, -1).join(" / ") || undefined,
        url,
      };
      made.push(track);
      readDuration(url, track);
    }
    useLocal.setState((s) => {
      const known = new Set(s.tracks.map((t) => t.id));
      const fresh = made.filter((t) => !known.has(t.id));
      for (const t of s.tracks) if (t.url) URL.revokeObjectURL(t.url);
      return { tracks: [...s.tracks, ...fresh], folder: folder || s.folder };
    });
    toast(`${made.length} song${made.length === 1 ? "" : "s"} added from this device`);
  },
  clear() {
    useLocal.setState((s) => {
      for (const t of s.tracks) if (t.url) URL.revokeObjectURL(t.url);
      return { tracks: [], folder: "" };
    });
  },
}));

/** Finds out how long each song is, so the list can show a running time */
function readDuration(url: string, track: Track) {
  const probe = new Audio();
  probe.preload = "metadata";
  probe.src = url;
  probe.addEventListener("loadedmetadata", () => {
    const seconds = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0;
    if (!seconds) return;
    useLocal.setState((s) => ({
      tracks: s.tracks.map((t) => (t.id === track.id ? { ...t, duration: seconds } : t)),
    }));
  });
}
