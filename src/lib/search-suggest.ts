/**
 * Live suggestions shown under the search box while typing. Phrases come
 * from the artists, films, scholars and genres the app knows. Typing shows
 * whole phrases that start with the text, plus the likely next word after
 * the words already typed. Nothing is searched until Enter or a tap.
 */
const PHRASES: string[] = [
  "Arijit Singh songs", "Arijit Singh romantic songs", "Arijit Singh sad songs", "Arijit Singh party songs",
  "Badshah party songs", "Neha Kakkar wedding songs", "Diljit Dosanjh Punjabi songs", "Punjabi party songs",
  "Kishore Kumar old songs", "Kishore Kumar romantic songs", "Mohammed Rafi old songs", "Lata Mangeshkar old songs",
  "Asha Bhosle songs", "Udit Narayan songs", "Sonu Nigam songs", "Shreya Ghoshal romantic songs",
  "Atif Aslam songs", "Alka Yagnik songs", "Kumar Sanu songs", "Sunidhi Chauhan songs",
  "Honey Singh songs", "Guru Randhawa songs", "Jubin Nautiyal songs", "Armaan Malik songs",
  "A R Rahman songs", "Pritam songs", "Mika Singh songs", "Anuradha Paudwal bhajan",
  "Shah Rukh Khan songs", "Salman Khan songs", "Aamir Khan songs", "Akshay Kumar songs",
  "Amitabh Bachchan songs", "Ajay Devgn songs", "Ranbir Kapoor songs", "Ranveer Singh songs",
  "Hrithik Roshan songs", "Bollywood party songs", "Bollywood romantic songs", "Old Bollywood songs",
  "Party DJ songs", "DJ Chetas remix", "Wedding DJ songs", "Bhajan songs", "Ghazal songs",
  "Naat sharif", "Qawwali", "Mufti Salman Azhari bayan", "Qari Ahmed Ali Falahi", "Dr. Zakir Naik lecture",
  "Maulana Tariq Jameel bayan", "Peer Ajmal Raza Qadri", "Mufti Menaz bayan", "Maulana Tariq Masood bayan",
  "Qari Mishary Rashid Alafasy", "Dr. Israr Ahmed bayan", "Quran Juz", "Surah Rahman", "Surah Yaseen", "Surah Al Mulk",
  "English pop hits", "Ed Sheeran songs", "Ed Sheeran romantic songs", "Taylor Swift songs",
  "Justin Bieber songs", "Bruno Mars songs", "Coldplay songs", "Imagine Dragons songs",
];

export function suggestTerms(input: string, limit = 6): string[] {
  const q = input.replace(/\s+/g, " ").replace(/^\s+/, "").toLowerCase();
  const base = q.trimEnd();
  if (base.length < 2) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (s: string) => {
    const k = s.toLowerCase();
    if (k === base || seen.has(k) || out.length >= limit) return;
    seen.add(k);
    out.push(s);
  };
  // Whole phrases that start with what was typed
  for (const p of PHRASES) if (p.toLowerCase().startsWith(base) && p.length > base.length) add(p);
  // Next word: after the typed words, the word most phrases continue with
  for (const p of PHRASES) {
    const pl = p.toLowerCase();
    if (!pl.startsWith(base + " ")) continue;
    const rest = pl.slice(base.length + 1).split(" ")[0];
    if (rest) add(p.slice(0, base.length + 1 + rest.length));
  }
  return out;
}

/** Name suggestions for the Hits By editor: words that start with the typed text */
export function suggestNames(query: string, names: string[], exclude: string[], limit = 5): string[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const skip = new Set(exclude.map((n) => n.toLowerCase()));
  return names
    .filter((n) => {
      const l = n.toLowerCase();
      return !skip.has(l) && (l.startsWith(q) || l.includes(` ${q}`));
    })
    .sort((a, b) => Number(!a.toLowerCase().startsWith(q)) - Number(!b.toLowerCase().startsWith(q)))
    .slice(0, limit);
}
