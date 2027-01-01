import type { TapeColor } from "./tapes";

const INK = "#16181a";
const PAPER = "#ffffff";

/** Category card fill: the category colour, shading into its darker tone */
export const cardGradient = (c: { bg: string; deep: string }) =>
  `radial-gradient(120% 80% at 100% 0%, rgb(255 255 255 / 0.30) 0%, rgb(255 255 255 / 0) 55%), linear-gradient(160deg, ${c.bg} 0%, ${c.bg} 30%, ${c.deep} 100%)`;

/** A child category inside a category, such as Bayan inside Islamic */
export interface CategoryPanel {
  id: string;
  name: string;
  blurb: string;
  /** What the panel shows */
  kind: "songs" | "parts" | "surah" | "ayat";
  /** Search phrases the batch loader draws from */
  queries: string[];
  /** Words that pick this panel's songs out of the app's own tapes */
  seed?: RegExp;
  /** Singers whose songs can be picked */
  singers: string[];
}

export interface Category {
  id: string;
  name: string;
  blurb: string;
  color: TapeColor;
  /** A second colour for the modern card gradients */
  tint: string;
  /** Search phrases the batch loader draws from */
  queries: string[];
  /** Singers whose songs can be picked */
  singers: string[];
  /** Child categories, each one can be shown or hidden */
  panels?: CategoryPanel[];
  /** Words that pick this category's songs out of the app's own tapes */
  seed: RegExp;
}

export const CATEGORIES: Category[] = [
  {
    id: "bollywood",
    name: "Bollywood Hits",
    blurb: "The songs everyone knows, new and old.",
    color: { bg: "#f5a800", fg: INK, deep: "#c47e00" },
    tint: "#ffd166",
    queries: [
      "bollywood latest hit songs",
      "bollywood songs 2025",
      "romantic bollywood songs",
      "bollywood love songs",
      "new bollywood songs",
      "best bollywood songs",
      "bollywood sad songs",
      "bollywood party songs",
    ],
    singers: [
      "Arijit Singh",
      "Kumar Sanu",
      "Mohammed Rafi",
      "Udit Narayan",
      "Alka Yagnik",
      "Neha Kakkar",
      "Shreya Ghoshal",
      "Badshah",
      "Pawan Singh",
      "Sonu Nigam",
      "Asha Bhosle",
      "Kishore Kumar",
    ],
    seed: /bollywood|arijit|singh|kumar|yagnik|neha|shreya|badshah|pawan|udit|rafi|sonu|asha|kishore/i,
  },
  {
    id: "wedding",
    name: "Indian Marriage",
    blurb: "Every happy marriage song and wedding DJ hit, in one place.",
    color: { bg: "#e0357b", fg: PAPER, deep: "#a01f59" },
    tint: "#ff8ac0",
    queries: [
      "indian wedding songs",
      "bollywood marriage songs",
      "wedding dj songs",
      "sangeet songs",
      "mehndi songs",
      "baraat entry songs",
      "haldi ceremony songs",
      "wedding reception songs",
      "happy wedding song",
      "bhangra wedding dance",
      "wedding love songs",
      "dhol wedding song",
    ],
    singers: [
      "Badshah",
      "Neha Kakkar",
      "Guru Randhawa",
      "Dhruv",
      "Vishal Dadlani",
      "B Praak",
      "Sachet-Parampara",
      "Tanishk Bagchi",
      "Raghav",
      "Hansika Motwani",
      "Sunidhi Chauhan",
      "Armaan Malik",
    ],
    seed: /wedding|marriage|shaadi|sangeet|mehndi|baraat|haldi|dj|dance/i,
  },
  {
    id: "islamic",
    name: "Islamic",
    blurb: "Bayan, Naat and Qawwali, the Quran in 30 Juz, and Aayaat.",
    color: { bg: "#12664f", fg: PAPER, deep: "#0a3d2f" },
    tint: "#34c39a",
    panels: [
      {
        id: "bayan",
        name: "Bayan",
        blurb: "Lectures and bayan in Urdu and English.",
        kind: "songs",
        seed: /bayan|lecture|khutba|tafsir|molana|maulana|mufti|speech|israr|tariq jameel|zakir naik/i,
        queries: [
          "bayan maulana in urdu",
          "islamic bayan lecture",
          "molana tariq jameel bayan",
          "mufti taqi usmani bayan",
          "dr israr ahmed bayan urdu",
          "peer zulfiqar ahmad bayan",
          "bayan religious speech",
          "khutba islam urdu",
          "tafsir bayan urdu",
          "islamic lecture urdu",
          "sabr bayan urdu",
          "namaz bayan urdu",
          "quran tafseer bayan urdu",
          "dr zakir naik bayan urdu",
          "mufti menk lecture urdu bayan",
          "bayan new islamic speech",
        ],
        singers: [
          "Mufti Menaz",
          "Maulana Abdul Rauf",
          "Dr. Zakir Naik",
          "Maulana Muhammad Kazim",
          "Mufti Rafi Usmani",
          "Maulana Abdul Bari",
          "Molana Tariq Jameel",
          "Mufti Taqi Usmani",
          "Dr Israr Ahmed",
          "Peer Zulfiqar Ahmad",
        ],
      },
      {
        id: "naat",
        name: "Naat & Qawwali",
        blurb: "Naat, hamd, sama and qawwali from the great masters.",
        kind: "songs",
        seed: /naat|qawwali|hamd|sama|nabi|milad|nadeem sarwar|sabri|warsi/i,
        queries: [
          "naat sharif",
          "qawwali",
          "sama qawwali",
          "hamd naat",
          "milad naat",
          "sufi qawwali band",
          "warsi brothers qawwali",
          "qawwali new",
        ],
        singers: [
          "Nadeem Sarwar",
          "Sabri Khan",
          "Harshdeep Kaur",
          "Fariha Khan",
          "Warsi Brothers",
          "Junaid Khan",
          "Mohammad Ali",
          "Owais Ghazi",
          "Attaullah Khan Jajrasiwala",
          "Shahbaz Imam",
        ],
      },
      {
        id: "parts",
        name: "Quran: 30 Juz",
        blurb: "The 30 Juz of the Quran: read them here, or listen on YouTube with the Urdu translation or in Arabic only.",
        kind: "parts",
        queries: [],
        singers: [],
      },
      {
        id: "surah",
        name: "Surah videos",
        blurb: "All 114 surahs on YouTube, with the Urdu translation or only Arabic recitation.",
        kind: "surah",
        queries: [],
        singers: [],
      },
      {
        id: "ayat",
        name: "Aayaat",
        blurb: "Five verses picked at random, with the translation and the recitation.",
        kind: "ayat",
        queries: [],
        singers: [],
      },
    ],
    queries: [
      "bayan maulana in urdu",
      "islamic bayan lecture",
      "naat sharif",
      "qawwali",
      "sama qawwali",
      "hamd naat",
      "milad naat",
      "sufi qawwali band",
      "quran tilawat mishary rashid alafasy",
      "tilawat quran full surah",
      "molana tariq jameel bayan",
      "naat sharif new",
      "quran recitation with urdu translation",
      "islamic bayan urdu new",
      "ramadan special naat",
      "qari mishary rashid tilawat",
    ],
    singers: [],
    seed: /bayan|naat|qawwali|sama|hamd|quran|islam|allah|mohammad/i,
  },
  {
    id: "punjabi",
    name: "Punjabi",
    blurb: "Bhangra, dhol and the newest Punjabi hits.",
    color: { bg: "#f4600f", fg: PAPER, deep: "#c44a06" },
    tint: "#ffab5e",
    queries: [
      "punjabi songs",
      "new punjabi song",
      "punjabi dj songs",
      "bhangra songs",
      "punjabi love songs",
      "punjabi old songs",
      "punjabi dance songs",
      "punjabi mashup",
    ],
    singers: [
      "Diljit Dosanjh",
      "Sidhu Moose Wala",
      "AP Dhillon",
      "Harddeep Singh",
      "Guru Randhawa",
      "Sharry Mann",
      "Amar Singh Chamkila",
      "Jagjit Singh",
    ],
    seed: /punjabi|bhangra|diljit|moose|dhillon|chamkila|jagjit/i,
  },
  {
    id: "devotional",
    name: "Bhajan & Devotional",
    blurb: "Aarti, bhajan and morning devotional songs.",
    color: { bg: "#7b3fa0", fg: PAPER, deep: "#4e2468" },
    tint: "#ffe08a",
    queries: [
      "bhajan songs",
      "aarti songs",
      "krishna bhajan",
      "hanuman bhajan",
      "morning devotional songs",
      "devotional bhajan songs",
      "radha krishna bhajan",
      "shiv bhajan",
    ],
    singers: [
      "Anuradha Paudwal",
      "Daler Mehndi",
      "Harbhajan Mann",
      "Suresh Wadkar",
      "Purnima Mishra",
      "Mansi Pandey",
      "Kamlesh Chauhan",
    ],
    seed: /bhajan|aarti|devotional|krishna|hanuman|ganesh|shiv|radha/i,
  },
  {
    id: "party",
    name: "Party & DJ",
    blurb: "Remixes and dance-floor songs for the loudest nights.",
    color: { bg: "#3b3fa8", fg: PAPER, deep: "#1c1f58" },
    tint: "#8f93f5",
    queries: [
      "dj bollywood remix",
      "party dance songs",
      "dj remix bollywood",
      "club bollywood songs",
      "dance remix songs",
      "party dj mashup",
      "bass drop bollywood remix",
      "sangeet dj remix",
    ],
    singers: ["Badshah", "DJ Chetas", "DJ Aqeel", "Himesh Reshammiya", "Vishal Dadlani", "Shruti Haasan"],
    seed: /dj|remix|party|dance|club|mashup/i,
  },
  {
    id: "retro",
    name: "Old Bollywood",
    blurb: "The songs your parents still hum.",
    color: { bg: "#00798c", fg: PAPER, deep: "#004451" },
    tint: "#59c9dc",
    queries: [
      "old bollywood songs",
      "classic bollywood songs",
      "old bollywood love songs",
      "90s bollywood songs",
      "retro bollywood songs",
      "old songs of india",
      "classic indian film songs",
      "old evergreen songs",
    ],
    singers: ["Mohammed Rafi", "Kishore Kumar", "Lata Mangeshkar", "Asha Bhosle", "Mukesh", "Kumar Sanu", "Alka Yagnik"],
    seed: /old|classic|retro|90s|kishore|lata|mukesh|rafi/i,
  },
  {
    id: "english",
    name: "English Hits",
    blurb: "English pop, rock and the songs on every playlist.",
    color: { bg: "#2f8fd8", fg: PAPER, deep: "#16639f" },
    tint: "#8fd0f7",
    queries: [
      "english pop hits",
      "english love songs",
      "english rock songs",
      "latest english songs",
      "english dance songs",
      "english acoustic songs",
      "best english songs playlist",
      "english sad songs",
    ],
    singers: ["Ed Sheeran", "Taylor Swift", "Adele", "The Weeknd", "Billie Eilish", "Bruno Mars", "Arijit Singh"],
    seed: /adele|sheeran|taylor|weeknd|billie|bruno|coldplay/i,
  },
];

export const findCategory = (id: string) => CATEGORIES.find((c) => c.id === id) ?? null;
