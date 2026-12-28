import { useState, type ReactNode } from "react";
import { artAt } from "../lib/format";
import type { Track } from "../types";
import { cn } from "../utils/cn";

const TINTS = ["#cf1f69", "#00697a", "#c47e00", "#2e3286", "#2c7a28", "#4d1f52", "#96200d"];

function tint(text: string) {
  let sum = 0;
  for (const ch of text) sum = (sum * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[sum % TINTS.length];
}

interface Props {
  track: Track;
  /** Rendered size in px, used to ask for an image that is sharp but not wasteful */
  size: number;
  wide?: boolean;
  /** Take the size of the parent instead */
  fill?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Artwork({ track, size, wide, fill, className, children }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  const src = artAt(track.art, size * 2);
  const logo = track.source === "radio";

  return (
    <span
      className={cn("relative block flex-none overflow-hidden rounded-[8px]", className)}
      style={{
        width: fill ? "100%" : wide ? Math.round((size * 16) / 9) : size,
        height: fill ? "100%" : size,
        background: logo ? "#fff" : tint(track.title),
      }}
    >
      {src && failed !== src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(src)}
          className={cn("size-full", logo ? (fill ? "object-contain p-[12%]" : "object-contain p-1") : "object-cover")}
        />
      ) : (
        <span
          className="grid size-full place-items-center leading-none font-extrabold text-white font-stretch-expanded"
          style={{ background: tint(track.title), fontSize: fill ? 72 : 18 }}
        >
          <span className="translate-y-[6%]">{[...track.title.replace(/[^\p{L}\p{N}]/gu, "")][0]?.toUpperCase() ?? "?"}</span>
        </span>
      )}
      {children}
    </span>
  );
}
