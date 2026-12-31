import { read, write } from "./storage";

/**
 * "New version available" check for the Android app, managed from GitHub.
 *
 * On startup the native app fetches `public/version.json` from the live
 * GitHub Pages site (falling back to the raw file on GitHub). When
 * `latestBuild` there is newer than this build, the app shows an update
 * notice with a button that opens the APK on the GitHub Release page —
 * so publishing a new version is only: bump version.json + the Android
 * versionCode/versionName, push a `v*` tag, and every installed app
 * notices on its next open. The web build is always current, so the
 * check only runs inside the native app.
 */

/** Must match versionCode in android/app/build.gradle */
export const CURRENT_BUILD = 4;

/** This build's version name. Must match versionName in android/app/build.gradle */
export const APP_VERSION = "1.2.5";

const VERSION_URLS = [
  "https://shaikhvajib.github.io/HumSafar_Music_app/version.json",
  "https://raw.githubusercontent.com/ShaikhVajib/HumSafar_Music_app/main/public/version.json",
];

/** Where the published releases live on GitHub */
export const GITHUB_RELEASES_URL =
  "https://github.com/ShaikhVajib/HumSafar_Music_app/releases/latest";

const DISMISSED_KEY = "dono.update-dismissed";

export interface UpdateInfo {
  latestBuild: number;
  latestVersion: string;
  apkUrl?: string;
  message?: string;
  force?: boolean;
}

function isNativeApp(): boolean {
  try {
    const cap = (window as unknown as {
      Capacitor?: {
        isNativePlatform?: () => boolean;
        Plugins?: Record<string, unknown>;
      };
    }).Capacitor;
    return Boolean(cap?.isNativePlatform?.() || cap?.Plugins?.HumSafarMedia);
  } catch {
    return false;
  }
}

/** Remembers the newest build whose notice the listener dismissed */
export function dismissUpdate(build: number) {
  write(DISMISSED_KEY, build);
}

/** The update newer than this app build, or null when up to date / offline */
export async function fetchUpdate(): Promise<UpdateInfo | null> {
  if (!isNativeApp()) return null;
  const dismissed = read<number>(DISMISSED_KEY, 0);
  for (const url of VERSION_URLS) {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: "no-cache" });
      if (!res.ok) continue;
      const data = (await res.json()) as Partial<UpdateInfo>;
      if (typeof data.latestBuild !== "number") continue;
      if (data.latestBuild <= CURRENT_BUILD || data.latestBuild <= dismissed) return null;
      return {
        latestBuild: data.latestBuild,
        latestVersion: typeof data.latestVersion === "string" ? data.latestVersion : "",
        apkUrl: typeof data.apkUrl === "string" && data.apkUrl ? data.apkUrl : undefined,
        message: typeof data.message === "string" && data.message ? data.message : undefined,
        force: data.force === true,
      };
    } catch {
      // Offline or host down: try the next source, stay silent otherwise
    } finally {
      window.clearTimeout(timer);
    }
  }
  return null;
}

/** The version currently published on GitHub, for display in Settings */
export interface LatestVersion {
  latestVersion: string;
  latestBuild: number;
  apkUrl?: string;
}

export async function fetchLatestVersion(): Promise<LatestVersion | null> {
  for (const url of VERSION_URLS) {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: "no-cache" });
      if (!res.ok) continue;
      const data = (await res.json()) as Partial<LatestVersion>;
      if (typeof data.latestBuild !== "number" || typeof data.latestVersion !== "string") continue;
      return {
        latestVersion: data.latestVersion,
        latestBuild: data.latestBuild,
        apkUrl: typeof data.apkUrl === "string" && data.apkUrl ? data.apkUrl : undefined,
      };
    } catch {
      // Offline or host down: try the next source, stay silent otherwise
    } finally {
      window.clearTimeout(timer);
    }
  }
  return null;
}
