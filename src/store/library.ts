import { create } from "zustand";
import { read, write } from "../lib/storage";
import type { Playlist, Track } from "../types";
import { toast } from "./ui";

interface LibraryState {
  liked: Track[];
  playlists: Playlist[];
  recent: Track[];
}

const KEY = "dono.library";
const RECENT_LIMIT = 60;

const saved = read<Partial<LibraryState>>(KEY, {});

export const useLibrary = create<LibraryState>(() => ({
  liked: saved.liked ?? [],
  playlists: saved.playlists ?? [],
  recent: saved.recent ?? [],
}));

useLibrary.subscribe((s) => write(KEY, s));

const has = (list: Track[], id: string) => list.some((t) => t.id === id);

export const useIsLiked = (id: string | undefined) => useLibrary((s) => (id ? has(s.liked, id) : false));

export function toggleLike(track: Track) {
  const { liked } = useLibrary.getState();
  useLibrary.setState({
    liked: has(liked, track.id) ? liked.filter((t) => t.id !== track.id) : [track, ...liked],
  });
}

export function remember(track: Track) {
  useLibrary.setState((s) => ({
    recent: [track, ...s.recent.filter((t) => t.id !== track.id)].slice(0, RECENT_LIMIT),
  }));
}

export function clearRecent() {
  const { recent } = useLibrary.getState();
  useLibrary.setState({ recent: [] });
  toast("Recently played cleared", { label: "Undo", run: () => useLibrary.setState({ recent }) });
}

export function createPlaylist(name: string, tracks: Track[], youtubeListId?: string): Playlist {
  const { playlists } = useLibrary.getState();
  const playlist: Playlist = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: name.trim() || "My playlist",
    color: playlists.length,
    tracks,
    ...(youtubeListId ? { youtubeListId } : {}),
  };
  useLibrary.setState({ playlists: [...playlists, playlist] });
  return playlist;
}

function change(id: string, edit: (p: Playlist) => Playlist) {
  useLibrary.setState((s) => ({ playlists: s.playlists.map((p) => (p.id === id ? edit(p) : p)) }));
}

export const renamePlaylist = (id: string, name: string) => change(id, (p) => ({ ...p, name: name.trim() || p.name }));

export function addToPlaylist(id: string, track: Track) {
  const playlist = useLibrary.getState().playlists.find((p) => p.id === id);
  if (!playlist) return;
  if (has(playlist.tracks, track.id)) {
    toast(`Already in ${playlist.name}`);
    return;
  }
  change(id, (p) => ({ ...p, tracks: [...p.tracks, track] }));
  toast(`Added to ${playlist.name}`);
}

export function removeFromPlaylist(id: string, trackId: string) {
  const before = useLibrary.getState().playlists.find((p) => p.id === id)?.tracks;
  if (!before) return;
  change(id, (p) => ({ ...p, tracks: p.tracks.filter((t) => t.id !== trackId) }));
  toast("Removed from playlist", { label: "Undo", run: () => change(id, (p) => ({ ...p, tracks: before })) });
}

export function moveInPlaylist(id: string, trackId: string, by: -1 | 1) {
  change(id, (p) => {
    const from = p.tracks.findIndex((t) => t.id === trackId);
    const to = from + by;
    if (from < 0 || to < 0 || to >= p.tracks.length) return p;
    const tracks = [...p.tracks];
    [tracks[from], tracks[to]] = [tracks[to], tracks[from]];
    return { ...p, tracks };
  });
}

export function deletePlaylist(id: string) {
  const { playlists } = useLibrary.getState();
  const gone = playlists.find((p) => p.id === id);
  if (!gone) return;
  useLibrary.setState({ playlists: playlists.filter((p) => p.id !== id) });
  toast(`Deleted ${gone.name}`, { label: "Undo", run: () => useLibrary.setState({ playlists }) });
}
