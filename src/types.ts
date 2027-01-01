export type Source = "youtube" | "audius" | "jamendo" | "radio" | "itunes" | "local" | "quran";
export type Side = "A" | "B";

export interface Track {
  /** `${source}:${sourceId}`, unique across the app */
  id: string;
  source: Source;
  sourceId: string;
  title: string;
  /** The untouched upload title, shown in search results where the detail matters */
  fullTitle?: string;
  artist: string;
  /** Upload channel for YouTube tracks — used to favour official uploads */
  channel?: string;
  film?: string;
  year?: number;
  /** Seconds. Missing for live radio. */
  duration?: number;
  art?: string;
  /** Direct audio address for everything that isn't YouTube */
  url?: string;
  /** Page for this track on the service it came from */
  link?: string;
  /** Other uploads of the same song, tried when the first is blocked */
  backups?: string[];
  license?: string;
  /** Station coordinates from the radio directory, for location ordering */
  geoLat?: number;
  geoLong?: number;
}

export interface QueueItem {
  key: string;
  track: Track;
  /** Position before shuffling, so shuffle can be undone */
  order: number;
}

export interface Playlist {
  id: string;
  name: string;
  color: number;
  tracks: Track[];
  /** Set when the playlist was copied from a YouTube playlist (its list= id) */
  youtubeListId?: string;
}
