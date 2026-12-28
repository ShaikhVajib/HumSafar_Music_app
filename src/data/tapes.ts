import type { Side, Track } from "../types";
import { CATALOG, type Row } from "./catalog";

export interface TapeColor {
  bg: string;
  /** Text that sits on bg */
  fg: string;
  /** A darker relative of bg, used for gradients */
  deep: string;
}

export interface Tape extends TapeColor {
  id: string;
  name: string;
  gujarati: string;
  blurb: string;
  /** Static tapes ship with the app; live ones fetch their sides */
  live?: "charts" | "radio" | "free" | "bgm" | "lofi" | "calm" | "ghazal" | "shayari";
  sideNames?: Record<Side, string>;
}

const INK = "#16181a";
const PAPER = "#ffffff";

export const TAPES: Tape[] = [
  {
    id: "drive",
    name: "Long Drive",
    gujarati: "લોંગ ડ્રાઇવ",
    blurb: "Windows down, no hurry to get there.",
    bg: "#f5a800",
    fg: INK,
    deep: "#c47e00",
  },
  {
    id: "love",
    name: "New Love",
    gujarati: "નવો પ્યાર",
    blurb: "For the weeks when every song is about them.",
    bg: "#cf1f69",
    fg: PAPER,
    deep: "#8f0f45",
  },
  {
    id: "rain",
    name: "First Rain",
    gujarati: "પહેલી વરસાદ",
    blurb: "Window seat, chai, and the first proper downpour.",
    bg: "#00697a",
    fg: PAPER,
    deep: "#004451",
  },
  {
    id: "dance",
    name: "Dance Floor",
    gujarati: "ડાન્સ ફ્લોર",
    blurb: "Wedding-tested. Nobody sits these out.",
    bg: "#45ad3f",
    fg: INK,
    deep: "#2c7a28",
  },
  {
    id: "broken",
    name: "Heartbreak",
    gujarati: "દિલ ટૂટ્યું",
    blurb: "Play it once, all the way through. You’ll feel better.",
    bg: "#2e3286",
    fg: PAPER,
    deep: "#1c1f58",
  },
  {
    id: "nineties",
    name: "The Nineties",
    gujarati: "નવ્વાનીનો દાખલો",
    blurb: "The songs that wore out the original cassettes.",
    bg: "#62b9e6",
    fg: INK,
    deep: "#3585b3",
  },
  {
    id: "evergreen",
    name: "Evergreen",
    gujarati: "સદાબહાર",
    blurb: "Your parents can sing these start to finish.",
    bg: "#1f5140",
    fg: PAPER,
    deep: "#12342a",
  },
  {
    id: "volume",
    name: "Full Volume",
    gujarati: "ફુલ વોલ્યુમ",
    blurb: "For the last set, the last lap, the last hour.",
    bg: "#ff6f1f",
    fg: INK,
    deep: "#c44a06",
  },
  {
    id: "twoam",
    name: "2 AM",
    gujarati: "રાતના બે વાજ્યે",
    blurb: "Headphones on, lights off.",
    bg: "#4d1f52",
    fg: PAPER,
    deep: "#301034",
  },
];

export const CHARTS: Tape = {
  id: "charts",
  name: "Today’s Charts",
  gujarati: "આજના હિટ",
  blurb: "What India and the US are buying on iTunes today.",
  bg: "#d6331a",
  fg: PAPER,
  deep: "#96200d",
  live: "charts",
};

export const RADIO: Tape = {
  id: "radio",
  name: "Live Radio",
  gujarati: "રેડિયો",
  blurb: "Real stations, on air right now. They keep playing with your screen off.",
  bg: "#3a4146",
  fg: PAPER,
  deep: "#22272b",
  live: "radio",
};

export const FREE: Tape = {
  id: "free",
  name: "Free Music",
  gujarati: "મફત સંગીત",
  blurb: "Full songs that independent artists give away.",
  bg: "#e8e4d2",
  fg: INK,
  deep: "#a9a48c",
  live: "free",
  sideNames: { A: "Desi", B: "Pop and rock" },
};

export const BGM: Tape = {
  id: "bgm",
  name: "BGM & NCS Beats",
  gujarati: "",
  blurb: "Instrumental BGM and NCS sounds only — no songs, pure background energy.",
  bg: "#7c3aed",
  fg: PAPER,
  deep: "#4c1d95",
  live: "bgm",
  sideNames: { A: "Instrumental", B: "Electronic" },
};

export const LOFI: Tape = {
  id: "lofi",
  name: "Lofi Songs",
  gujarati: "",
  blurb: "Lofi songs only — soft sung lofi with vocals, not just beats.",
  bg: "#0d9488",
  fg: PAPER,
  deep: "#115e59",
  live: "lofi",
  sideNames: { A: "Lofi Songs", B: "Hindi Lofi" },
};

export const CALM: Tape = {
  id: "calm",
  name: "Relaxing & Soul",
  gujarati: "",
  blurb: "Calm mind sounds and soul-touching tunes only — nothing loud, nothing rushed.",
  bg: "#5b8c5a",
  fg: PAPER,
  deep: "#386641",
  live: "calm",
  sideNames: { A: "Relaxing", B: "Peaceful" },
};

export const GHAZAL_NIGHT: Tape = {
  id: "ghazal-night",
  name: "Ghazal Night",
  gujarati: "",
  blurb: "Soft ghazals for the night — Jagjit Singh, Mehdi Hassan, Talat Aziz and the legends.",
  bg: "#4a2566",
  fg: PAPER,
  deep: "#2d1542",
  live: "ghazal",
  sideNames: { A: "Ghazals", B: "Legendary Ghazals" },
};

export const SHAYARI: Tape = {
  id: "shayari",
  name: "Sher-o-Shayari",
  gujarati: "",
  blurb: "Sher, shayari and poetry recitations — for quiet, thoughtful evenings.",
  bg: "#92600f",
  fg: PAPER,
  deep: "#6b4408",
  live: "shayari",
  sideNames: { A: "Shayari", B: "Romantic Shayari" },
};

export const ALL_TAPES: Tape[] = [CHARTS, ...TAPES, RADIO, FREE, BGM, LOFI, CALM, GHAZAL_NIGHT, SHAYARI];

/** Colours handed out to playlists people make themselves */
export const PLAYLIST_COLORS: TapeColor[] = [
  { bg: "#62b9e6", fg: INK, deep: "#3585b3" },
  { bg: "#cf1f69", fg: PAPER, deep: "#8f0f45" },
  { bg: "#f5a800", fg: INK, deep: "#c47e00" },
  { bg: "#00697a", fg: PAPER, deep: "#004451" },
  { bg: "#ff6f1f", fg: INK, deep: "#c44a06" },
  { bg: "#4d1f52", fg: PAPER, deep: "#301034" },
  { bg: "#45ad3f", fg: INK, deep: "#2c7a28" },
];

export const PLAIN_COLOR: TapeColor = { bg: "#3a4146", fg: PAPER, deep: "#22272b" };

const ART_HOST = "https://is1-ssl.mzstatic.com/image/thumb/";

function toTrack(row: Row): Track {
  const [id, title, gujarati, artist, film, year, duration, art, backups] = row;
  return {
    id: `youtube:${id}`,
    source: "youtube",
    sourceId: id,
    title,
    gujarati: gujarati || undefined,
    artist,
    film: film || undefined,
    year: year || undefined,
    duration: duration || undefined,
    art: art ? `${ART_HOST}${art}/600x600bb.jpg` : undefined,
    link: `https://www.youtube.com/watch?v=${id}`,
    backups,
  };
}

const sides: Record<string, Record<Side, Track[]>> = {};
for (const [id, tape] of Object.entries(CATALOG)) {
  sides[id] = { A: tape.A.map(toTrack), B: tape.B.map(toTrack) };
}

export function tapeSides(id: string): Record<Side, Track[]> | null {
  return sides[id] ?? null;
}

export const EVERY_TRACK: Track[] = Object.values(sides).flatMap((s) => [...s.A, ...s.B]);

export const SIDE_NAMES: Record<Side, string> = { A: "Bollywood", B: "English" };
