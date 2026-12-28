/**
 * Faces for the "Islamic Reciters" row shown on Home/Search when Islamic is
 * the only category enabled. No photos are bundled: each reciter gets a
 * flat-colour disc with their initials, like the Hits By faces row.
 */
export interface Reciter {
  name: string;
  /** Flat disc colour (white initials sit on top) */
  color: string;
}

export const RECITERS: Reciter[] = [
  { name: "Mishary Rashid Alafasy", color: "#12664f" },
  { name: "Abdul Basit Abdul Samad", color: "#155e75" },
  { name: "Maher Al Muaiqly", color: "#713f12" },
  { name: "Saad Al Ghamdi", color: "#14532d" },
  { name: "Abdul Rahman Al-Sudais", color: "#134e4a" },
  { name: "Muhammad Siddiq Al-Minshawi", color: "#164e63" },
  { name: "Ahmed ibn Ali al-Ajamy", color: "#365314" },
  { name: "Abdul Rahman Al-Ossi", color: "#7c2d12" },
];
