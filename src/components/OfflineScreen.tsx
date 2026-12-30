import { WifiSlashIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

/**
 * Full-screen notice shown while the device is offline. HumSafar streams
 * songs from YouTube, so playback needs a connection. The screen goes
 * away by itself when the connection returns; "Continue anyway" hides
 * it for now (songs stored on this device keep playing), and it comes
 * back on the next offline event.
 */
export function OfflineScreen() {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [dismissed, setDismissed] = useState(false);
  const [stillOffline, setStillOffline] = useState(false);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      setDismissed(false);
      setStillOffline(false);
    };
    const goOffline = () => {
      setOnline(false);
      setDismissed(false);
      setStillOffline(false);
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  if (online || dismissed) return null;

  const tryAgain = () => {
    if (navigator.onLine) {
      setOnline(true);
      setDismissed(false);
      setStillOffline(false);
    } else {
      setStillOffline(true);
    }
  };

  return (
    <div
      role="alertdialog"
      aria-label="You are offline"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-8 text-center text-white"
      style={{
        background:
          "linear-gradient(160deg, #1a0b2e 0%, #6d1039 45%, #fa2d48 85%, #ff9500 125%)",
      }}
    >
      <img
        src={`${import.meta.env.BASE_URL}humsafar-logo-gradient.svg`}
        alt=""
        className="mb-6 size-20"
      />
      <span className="mb-5 grid size-16 place-items-center rounded-full bg-white/15 ring-1 ring-white/30">
        <WifiSlashIcon size={30} weight="fill" />
      </span>
      <h1 className="text-[26px] font-black tracking-tight">You're offline</h1>
      <p className="mt-2.5 max-w-[340px] text-[15px] leading-relaxed text-white/80">
        HumSafar plays songs from YouTube, so it needs an internet connection.
        Check your Wi-Fi or mobile data, then try again.
      </p>
      {stillOffline && (
        <p className="mt-3 text-[13.5px] font-semibold text-white">
          Still offline — check your connection and try again.
        </p>
      )}
      <button
        type="button"
        onClick={tryAgain}
        className="mt-7 rounded-full bg-white px-7 py-3 text-[15px] font-bold text-ink shadow-[0_10px_28px_rgb(0_0_0/0.35)] transition-transform active:scale-95"
      >
        Try again
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="mt-3 rounded-full px-5 py-2.5 text-[14px] font-semibold text-white/85 ring-1 ring-white/40 transition-transform active:scale-95"
      >
        Continue anyway
      </button>
      <p className="mt-6 max-w-[300px] text-[12.5px] text-white/60">
        Songs on this device still play while you're offline.
      </p>
    </div>
  );
}
