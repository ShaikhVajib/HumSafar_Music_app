import { ArrowDownIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { dismissUpdate, fetchUpdate, type UpdateInfo } from "../lib/update-check";

/**
 * "Naya version aa gaya hai" notice for the Android app. The version data
 * is fetched live from GitHub (public/version.json), so a new release can
 * be announced to every installed app without touching the app itself.
 * Dismissing remembers that build; the notice never shows on the web.
 */
export function UpdateNotice() {
  const [info, setInfo] = useState<UpdateInfo | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchUpdate().then((u) => {
      if (alive) setInfo(u);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!info) return null;

  const later = () => {
    dismissUpdate(info.latestBuild);
    setInfo(null);
  };

  return (
    <div
      role="status"
      aria-label="Naya version available hai"
      className="fixed inset-x-3 bottom-[9.25rem] z-40 mx-auto max-w-md rounded-[22px] bg-ink p-4 text-paper shadow-[0_18px_50px_rgb(0_0_0/0.35)] min-[70rem]:bottom-5"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 flex-none place-items-center rounded-full bg-accent text-white">
          <ArrowDownIcon size={19} weight="bold" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] leading-tight font-bold">
            Naya version aa gaya hai{info.latestVersion ? ` (${info.latestVersion})` : ""}
          </p>
          <p className="mt-1 text-[14px] leading-snug text-paper/75">
            {info.message || "HumSafar ka naya update GitHub par available hai."}
          </p>
          <div className="mt-3 flex items-center gap-2">
            {info.apkUrl && (
              <button
                type="button"
                onClick={() => {
                  // In the Android app Capacitor opens external links in
                  // the browser, landing on the GitHub Release download.
                  window.location.href = info.apkUrl as string;
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-5 text-[15px] font-bold text-white shadow-[0_6px_18px_rgb(250_45_72/0.4)] transition hover:bg-accent-deep active:scale-95"
              >
                <ArrowDownIcon size={16} weight="bold" />
                <span>Update</span>
              </button>
            )}
            {!info.force && (
              <button
                type="button"
                onClick={later}
                className="inline-flex min-h-10 items-center rounded-full px-4 text-[15px] font-semibold text-paper/80 transition hover:bg-white/10 active:scale-95"
              >
                Later
              </button>
            )}
          </div>
        </div>
        {!info.force && (
          <button
            type="button"
            aria-label="Dismiss update notice"
            onClick={later}
            className="grid size-9 flex-none place-items-center rounded-full text-paper/70 transition hover:bg-white/10 hover:text-paper active:scale-90"
          >
            <XIcon size={18} weight="bold" />
          </button>
        )}
      </div>
    </div>
  );
}
