import type { TapeColor } from "./tapes";

/**
 * A face on the Home "Hits By" row. Actors bring the hit songs from their
 * films; singers bring songs sung in their own voice, so a singer's list
 * is filtered to tracks whose artist credit really is that singer.
 */
export interface HitsPerson {
  id: string;
  name: string;
  kind: "actor" | "singer";
  /** Circular face photo shown on Home (served from public/faces) */
  face: string;
  blurb: string;
  /** Accent colour for the person page hero */
  color: TapeColor;
  /** Rotating search phrases for the endless song batches */
  queries: string[];
  /** Singers only: keep a song only when the artist credit matches */
  voiceTest?: RegExp;
}

export const HITS_BY: HitsPerson[] = [
  {
    id: "salman-khan",
    name: "Salman Khan",
    kind: "actor",
    face: `${import.meta.env.BASE_URL}faces/salman-khan.jpg`,
    blurb: "All the blockbuster songs from his films, from Dabangg to Bajrangi Bhaijaan.",
    color: { bg: "#f5a800", deep: "#9a6a00", fg: "#16181a" },
    queries: [
      "Salman Khan songs",
      "Salman Khan hit songs",
      "Dabangg songs",
      "Bajrangi Bhaijaan songs",
      "Maine Pyar Kiya songs",
      "Hum Dil De Chuke Sanam songs",
      "Mujhse Shaadi Karogi songs",
      "Tere Naam songs",
    ],
  },
  {
    id: "shah-rukh-khan",
    name: "Shah Rukh Khan",
    kind: "actor",
    face: `${import.meta.env.BASE_URL}faces/shah-rukh-khan.jpg`,
    blurb: "Romantic and blockbuster hits from his films, from Dilwale Dulhania Le Jayenge to Pathaan.",
    color: { bg: "#e0357b", deep: "#a01f59", fg: "#ffffff" },
    queries: [
      "Shah Rukh Khan songs",
      "Shah Rukh Khan hit songs",
      "Dilwale Dulhania Le Jayenge songs",
      "Kuch Kuch Hota Hai songs",
      "Devdas songs",
      "Veer Zaara songs",
      "Chennai Express songs",
      "Pathaan songs",
    ],
  },
  {
    id: "emraan-hashmi",
    name: "Emraan Hashmi",
    kind: "actor",
    face: `${import.meta.env.BASE_URL}faces/emraan-hashmi.jpg`,
    blurb: "The romantic chartbusters from his films — Murder, Raaz, Jannat and Aashiqui 2.",
    color: { bg: "#2563eb", deep: "#1e40af", fg: "#ffffff" },
    queries: [
      "Emraan Hashmi songs",
      "Emraan Hashmi hit songs",
      "Murder songs",
      "Raaz songs",
      "Jannat songs",
      "Aashiqui 2 songs",
      "Gangster songs",
      "Once Upon a Time in Mumbaai songs",
    ],
  },
  {
    id: "kk",
    name: "KK",
    kind: "singer",
    face: `${import.meta.env.BASE_URL}faces/kk.jpg`,
    blurb: "Sung by KK himself — his soulful romantic hits, in his own voice.",
    color: { bg: "#7c3aed", deep: "#5b21b6", fg: "#ffffff" },
    queries: ["KK songs", "KK hit songs", "KK Bollywood romantic songs", "KK evergreen songs"],
    voiceTest: /(^|[^a-z])k\.?k([^a-z]|$)/,
  },
  {
    id: "arijit-singh",
    name: "Arijit Singh",
    kind: "singer",
    face: `${import.meta.env.BASE_URL}faces/arijit-singh.jpg`,
    blurb: "Sung by Arijit Singh himself — heart-touching hits in his own voice.",
    color: { bg: "#0284c7", deep: "#075985", fg: "#ffffff" },
    queries: ["Arijit Singh songs", "Arijit Singh hit songs", "Arijit Singh romantic songs", "Arijit Singh sad songs"],
    voiceTest: /arijit/,
  },
  {
    id: "kishore-kumar",
    name: "Kishore Kumar",
    kind: "singer",
    face: `${import.meta.env.BASE_URL}faces/kishore-kumar.jpg`,
    blurb: "Sung by Kishore Kumar himself — timeless classics in his own voice.",
    color: { bg: "#ea580c", deep: "#c2410c", fg: "#ffffff" },
    queries: ["Kishore Kumar songs", "Kishore Kumar hit songs", "Kishore Kumar evergreen songs", "Kishore Kumar romantic songs"],
    voiceTest: /kishore/,
  },
  {
    id: "lata-mangeshkar",
    name: "Lata Mangeshkar",
    kind: "singer",
    face: `${import.meta.env.BASE_URL}faces/lata-mangeshkar.jpg`,
    blurb: "Sung by Lata Mangeshkar herself — the Nightingale's eternal hits, in her own voice.",
    color: { bg: "#9f1239", deep: "#881337", fg: "#ffffff" },
    queries: ["Lata Mangeshkar songs", "Lata Mangeshkar hit songs", "Lata Mangeshkar evergreen songs", "Lata Mangeshkar romantic songs"],
    voiceTest: /lata/,
  },
  {
    id: "mohammed-rafi",
    name: "Mohammed Rafi",
    kind: "singer",
    face: `${import.meta.env.BASE_URL}faces/mohammed-rafi.jpg`,
    blurb: "Sung by Mohammed Rafi himself — golden-era classics in his own voice.",
    color: { bg: "#0f766e", deep: "#115e59", fg: "#ffffff" },
    queries: ["Mohammed Rafi songs", "Mohammed Rafi hit songs", "Mohd Rafi evergreen songs", "Mohammed Rafi romantic songs"],
    voiceTest: /rafi/,
  },
];
