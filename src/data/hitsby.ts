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

/** The id a custom (user-added) Hits By person gets, stable per name */
export function customHitId(name: string): string {
  return `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`;
}

const CUSTOM_HIT_COLORS: TapeColor[] = [
  { bg: "#f5a800", deep: "#9a6a00", fg: "#16181a" },
  { bg: "#e0357b", deep: "#a01f59", fg: "#ffffff" },
  { bg: "#2563eb", deep: "#1e40af", fg: "#ffffff" },
  { bg: "#7c3aed", deep: "#5b21b6", fg: "#ffffff" },
  { bg: "#0284c7", deep: "#075985", fg: "#ffffff" },
  { bg: "#ea580c", deep: "#7c2d12", fg: "#ffffff" },
  { bg: "#0f766e", deep: "#115e59", fg: "#ffffff" },
  { bg: "#9f1239", deep: "#881337", fg: "#ffffff" },
];

/** A user-added Hits By person: no face photo (initials are shown instead) */
export function customHitPerson(name: string): HitsPerson {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return {
    id: customHitId(name),
    name,
    kind: "actor",
    face: "",
    blurb: `Hit songs you picked — from ${name}'s films and albums.`,
    color: CUSTOM_HIT_COLORS[hash % CUSTOM_HIT_COLORS.length],
    queries: [`${name} songs`, `${name} hit songs`, `${name} movie songs`, `${name} evergreen songs`],
  };
}

/** The Hits By row the listener has chosen: built-ins plus their own names,
 *  minus the people they removed */
export function allHitsPeople(customNames: string[] = [], hiddenIds: string[] = []): HitsPerson[] {
  const customs = customNames
    .map(customHitPerson)
    .filter((p) => !HITS_BY.some((b) => b.name.toLowerCase() === p.name.toLowerCase()));
  return [...HITS_BY, ...customs].filter((p) => !hiddenIds.includes(p.id));
}

/** Finds a Hits By person by id, including user-added names */
export function findHitsPerson(id: string, customNames: string[] = []): HitsPerson | undefined {
  return [...HITS_BY, ...customNames.map(customHitPerson)].find((p) => p.id === id);
}

/** Well-known film and playback names offered while typing in the Hits By editor */
export const NAME_SUGGESTIONS: string[] = [
  "Amitabh Bachchan", "Shah Rukh Khan", "Salman Khan", "Aamir Khan", "Akshay Kumar", "Ajay Devgn",
  "Ranbir Kapoor", "Ranveer Singh", "Hrithik Roshan", "Sanjay Dutt", "Dharmendra", "Rajesh Khanna",
  "Dev Anand", "Govinda", "Anil Kapoor", "Shahid Kapoor", "Varun Dhawan", "Sidharth Malhotra",
  "Kartik Aaryan", "Emraan Hashmi", "Saif Ali Khan", "Sunny Deol", "Madhuri Dixit",
  "Sridevi", "Kajol", "Alia Bhatt", "Deepika Padukone", "Katrina Kaif", "Priyanka Chopra",
  "Lata Mangeshkar", "Asha Bhosle", "Kishore Kumar", "Mohammed Rafi", "Mukesh", "Kumar Sanu",
  "Udit Narayan", "Sonu Nigam", "Shreya Ghoshal", "Alka Yagnik", "Atif Aslam", "Sunidhi Chauhan",
  "Arijit Singh", "Neha Kakkar", "Badshah", "Honey Singh", "Mika Singh", "Diljit Dosanjh",
  "Guru Randhawa", "Jubin Nautiyal", "Armaan Malik", "A R Rahman", "Pritam", "Shaan", "KK",
  "Mohit Chauhan", "Vishal Mishra", "Anuradha Paudwal", "Hemant Kumar", "Talat Mahmood",
  "Manna Dey", "Geeta Dutt", "Kailash Kher", "Jagjit Singh", "Ghulam Ali",
];
