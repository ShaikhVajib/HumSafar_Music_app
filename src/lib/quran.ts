import type { Track } from "../types";
import { getJson } from "./net";

const API = "https://api.alquran.cloud/v1";
const AUDIO = "https://cdn.islamic.network/quran/audio/128/ar.alafasy";

export interface QuranAyah {
  /** "2:255" */
  key: string;
  surah: number;
  surahName: string;
  ayah: number;
  /** Number of the ayah in the whole Quran, 1 to 6236 */
  global: number;
  ar: string;
  en: string;
}

export interface QuranPart {
  number: number;
  ayahs: QuranAyah[];
}

interface ApiAyah {
  number: number;
  text: string;
  numberInSurah: number;
  surah: { number: number; englishName: string };
}

interface ApiJuz {
  code: number;
  data: { number: number; ayahs: ApiAyah[] };
}

interface ApiAyahOne {
  number: number;
  text: string;
  audio: string;
  numberInSurah: number;
  surah: { number: number; englishName: string };
}

/** The audio of one ayah, straight from the recitation CDN */
export const ayahAudio = (global: number) => `${AUDIO}/${global}.mp3`;

const parts = new Map<number, Promise<QuranPart>>();

/** Drops the in-memory Juz cache (Settings → Clear cache) */
export function clearQuranCache() {
  parts.clear();
}

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** The service allows about twelve calls a second, so slow down and try again */
async function ask<T>(url: string, signal?: AbortSignal, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await getJson<T>(url, signal, 20000);
    } catch (err) {
      last = err;
      if (signal?.aborted) throw err;
      await wait(500 * (i + 1));
    }
  }
  throw last;
}

/** One thirtieth of the Quran: Arabic, English translation, and the ayah numbers */
export function fetchPart(number: number): Promise<QuranPart> {
  const hit = parts.get(number);
  if (hit) return hit;
  const job = Promise.all([
    ask<ApiJuz>(`${API}/juz/${number}/quran-uthmani`),
    ask<ApiJuz>(`${API}/juz/${number}/en.sahih`),
  ]).then(([arabic, english]) => {
    const words = new Map(english.data.ayahs.map((a) => [a.number, a.text]));
    return {
      number,
      ayahs: arabic.data.ayahs.map((a) => ({
        key: `${a.surah.number}:${a.numberInSurah}`,
        surah: a.surah.number,
        surahName: a.surah.englishName,
        ayah: a.numberInSurah,
        global: a.number,
        ar: a.text.replace(/^﻿/, ""),
        en: words.get(a.number) ?? "",
      })),
    };
  });
  parts.set(number, job);
  job.catch(() => parts.delete(number));
  return job;
}

/** One ayah at random, with its translation and its recitation */
export async function fetchRandomAyah(signal?: AbortSignal): Promise<QuranAyah> {
  const picked = await ask<{ data: ApiAyahOne }>(`${API}/ayah/random/ar.alafasy`, signal);
  const one = picked.data;
  await wait(150);
  const translated = await ask<{ data: { text: string } }>(
    `${API}/ayah/${one.surah.number}:${one.numberInSurah}/en.sahih`,
    signal,
  ).catch(() => ({ data: { text: "" } }));
  return {
    key: `${one.surah.number}:${one.numberInSurah}`,
    surah: one.surah.number,
    surahName: one.surah.englishName,
    ayah: one.numberInSurah,
    global: one.number,
    ar: one.text.replace(/^﻿/, ""),
    en: translated.data.text,
  };
}

/** An ayah as a song the app can play */
export function ayahTrack(ayah: QuranAyah): Track {
  return {
    id: `quran:${ayah.key}`,
    source: "quran",
    sourceId: ayah.key,
    title: `${ayah.surahName} · ${ayah.key}`,
    artist: "Quran",
    film: ayah.en,
    url: ayahAudio(ayah.global),
    link: `https://quran.com/${ayah.key}`,
  };
}

/** The full-para Urdu-translation playlist on YouTube (Juz/Para 1 to 30) */
export const PARA_URDU_PLAYLIST =
  "https://www.youtube.com/playlist?list=PLfty3tvJoMC3aAIYP7AfF2tiZXS5VIS6i";

/** [videoId, seconds] for para 1 to 30 in that playlist, in order */
const PARA_URDU: [string, number][] = [
  ["dXxh8tmUimc", 5406], ["vI2SSVfEbqo", 5345], ["PuCPBtL-Afg", 5445], ["TVU_ioV5VHU", 5506],
  ["OHkqFZaHnHc", 5284], ["xYmQ4u34dVs", 5383], ["-7bRkBWwZps", 6029], ["Se7rwviZAYk", 5956],
  ["kV7X8UazbiM", 5748], ["3TVg-gsoBQI", 5498], ["UqV4-PMXhlA", 5901], ["m9_xKqXBE2I", 6113],
  ["L7Es0nS5t5k", 5923], ["Vnlg3dBDQ2U", 5498], ["_9ZGdg3ned4", 5610], ["OeWCd-wPU7w", 5722],
  ["sqxtYDxJMj4", 5418], ["ztYZsu7VkwE", 5842], ["rk3HzBpON-s", 5704], ["SXTeDQQh5Yo", 5252],
  ["jw2Ivpvzq40", 5583], ["7oyTqWDBrTA", 5582], ["-5fTXd_FOLg", 6208], ["9dtCljGhlzw", 5450],
  ["C8PNZK8gJSg", 6004], ["3ChHhArhE4A", 5873], ["7WUb9R2Vyyo", 6188], ["GM0hTWenz6M", 5761],
  ["uThyW2XtHwY", 6008], ["HIVx-Nxm1No", 6286],
];

/** Para n as a playable YouTube track: the full part with the Urdu translation */
export function paraUrduTrack(para: number): Track {
  const [id, len] = PARA_URDU[para - 1] ?? PARA_URDU[0];
  return {
    id: `youtube:${id}`,
    source: "youtube",
    sourceId: id,
    title: `Quran Para ${para} · Urdu Translation`,
    fullTitle: `Quran-Para${String(para).padStart(2, "0")}/30-Urdu Translation`,
    artist: "Quran Channel",
    duration: len,
    art: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
    link: `https://www.youtube.com/watch?v=${id}`,
  };
}

/** The 114 surahs by their familiar English names, surah 1 first */
export const SURAH_NAMES = [
  "Al-Fatiha", "Al-Baqarah", "Aal-e-Imran", "An-Nisa", "Al-Ma'idah", "Al-An'am", "Al-A'raf",
  "Al-Anfal", "At-Tawbah", "Yunus", "Hud", "Yusuf", "Ar-Ra'd", "Ibrahim", "Al-Hijr", "An-Nahl",
  "Al-Isra", "Al-Kahf", "Maryam", "Taha", "Al-Anbiya", "Al-Hajj", "Al-Mu'minun", "An-Nur",
  "Al-Furqan", "Ash-Shu'ara", "An-Naml", "Al-Qasas", "Al-Ankabut", "Ar-Rum", "Luqman", "As-Sajdah",
  "Al-Ahzab", "Saba", "Fatir", "Ya-Sin", "As-Saffat", "Sad", "Az-Zumar", "Ghafir", "Fussilat",
  "Ash-Shura", "Az-Zukhruf", "Ad-Dukhan", "Al-Jathiyah", "Al-Ahqaf", "Muhammad", "Al-Fath",
  "Al-Hujurat", "Qaf", "Adh-Dhariyat", "At-Tur", "An-Najm", "Al-Qamar", "Ar-Rahman", "Al-Waqi'ah",
  "Al-Hadid", "Al-Mujadila", "Al-Hashr", "Al-Mumtahanah", "As-Saff", "Al-Jumu'ah", "Al-Munafiqun",
  "At-Taghabun", "At-Talaq", "At-Tahrim", "Al-Mulk", "Al-Qalam", "Al-Haqqah", "Al-Ma'arij", "Nuh",
  "Al-Jinn", "Al-Muzzammil", "Al-Muddaththir", "Al-Qiyamah", "Al-Insan", "Al-Mursalat", "An-Naba",
  "An-Nazi'at", "Abasa", "At-Takwir", "Al-Infitar", "Al-Mutaffifin", "Al-Inshiqaq", "Al-Buruj",
  "At-Tariq", "Al-A'la", "Al-Ghashiyah", "Al-Fajr", "Al-Balad", "Ash-Shams", "Al-Layl", "Ad-Duha",
  "Ash-Sharh", "At-Tin", "Al-Alaq", "Al-Qadr", "Al-Bayyinah", "Az-Zalzalah", "Al-Adiyat",
  "Al-Qari'ah", "At-Takathur", "Al-Asr", "Al-Humazah", "Al-Fil", "Quraysh", "Al-Ma'un",
  "Al-Kawthar", "Al-Kafirun", "An-Nasr", "Al-Masad", "Al-Ikhlas", "Al-Falaq", "An-Nas",
];
