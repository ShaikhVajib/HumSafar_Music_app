import { useEffect, useRef, useState, type CSSProperties } from "react";
import { APP_VERSION } from "../lib/update-check";

/**
 * App opening (loading) screen: badge, wordmark reveal, tagline,
 * pulsing logo rings and bouncing dots on a deep glowing gradient, then a fade into the app. Shows for about
 * two seconds on every launch and can be tapped away early. Purely
 * presentational — it never touches playback or startup data.
 */
export function SplashScreen() {
  const [phase, setPhase] = useState<"show" | "fade" | "gone">("show");
  const timers = useRef<number[]>([]);

  useEffect(() => {
    timers.current.push(window.setTimeout(() => setPhase("fade"), 1900));
    timers.current.push(window.setTimeout(() => setPhase("gone"), 2500));
    return () => timers.current.forEach((t) => window.clearTimeout(t));
  }, []);

  if (phase === "gone") return null;

  const skip = () => {
    if (phase !== "show") return;
    setPhase("fade");
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current.push(window.setTimeout(() => setPhase("gone"), 600));
  };

  const letters = "HumSafar".split("");

  return (
    <div
      role="status"
      aria-label="HumSafar loading"
      onClick={skip}
      className={`splash-screen${phase === "fade" ? " splash-fade" : ""}`}
    >
      <span className="splash-orb splash-orb-1" aria-hidden="true" />
      <span className="splash-orb splash-orb-2" aria-hidden="true" />
      <div className="splash-logowrap">
        <span className="splash-ring" aria-hidden="true" />
        <span className="splash-ring splash-ring-2" aria-hidden="true" />
        <div className="splash-badge">
          <img src={`${import.meta.env.BASE_URL}humsafar-logo-gradient.svg`} alt="" className="splash-badge-img" />
        </div>
      </div>
      <div className="splash-wordmark" aria-label="HumSafar">
        {letters.map((ch, i) => (
          <span
            key={i}
            className="splash-letter"
            style={{ "--d": `${0.45 + i * 0.07}s` } as CSSProperties}
          >
            {ch}
          </span>
        ))}
      </div>
      <p className="splash-tagline">
        Bollywood, Islamic &amp; English music
        <br />
        in one place — 100% free
      </p>
      <div className="splash-dots" aria-hidden="true">
        <span style={{ "--d": "0s" } as CSSProperties} />
        <span style={{ "--d": "0.18s" } as CSSProperties} />
        <span style={{ "--d": "0.36s" } as CSSProperties} />
      </div>
      <p className="splash-free">100% FREE · NO ADS</p>
      <p className="splash-ver">HumSafar v{APP_VERSION}</p>
    </div>
  );
}
