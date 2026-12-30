# HumSafar on Android

The same codebase ships two ways: an installable web app (PWA), and a native
Android app (Capacitor) that wraps the built web app in a WebView.

- App id: `com.humsafar.app` · App name: `HumSafar`
- Minimum Android: API 22 (Android 5.1) · Target: API 34 (Android 14)
- The `android/` project is already configured in this repo — no `cap init`
  or `cap add android` needed.

## 1. Installable PWA (works today, no Play Store needed)

- `public/manifest.webmanifest` — name, icons (192/512), theme colour, standalone display.
- `public/sw.js` — caches the app shell so the installed app opens instantly.
- `public/icon-*.png`, `public/apple-touch-icon.png` — app icons.
- The build is a single `dist/index.html` plus the files in `public/`.

Serve `dist/` over HTTPS. On an Android phone in Chrome: **⋮ → Install app**.
The app then launches full-screen from the home screen with the HumSafar icon.

## 2. Android APK (Capacitor)

### Prerequisites on your PC

- **Node.js** (for the web build)
- **JDK 17** — important: this project uses Android Gradle Plugin 8.2, which
  is built for JDK 17. JDK 21 makes the dex-merging tasks hang, so use 17.
- **Android SDK** command-line tools, then install the packages:
  `platforms;android-34`, `build-tools;34.0.0`, `platform-tools`
  (accept the licences with `sdkmanager --licenses`). Android Studio also works.

### Build a debug APK (installable on any phone for testing)

```bash
npm install
npm run build          # web build into dist/
npx cap sync android   # copies dist/ into android/app/src/main/assets/public
cd android
./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk` (about 6 MB,
debug-signed). Copy it to a phone and tap it to install (allow installs from
Files/browser when Android asks).

Or open the project in Android Studio instead of using Gradle directly:

```bash
npx cap open android
```

### Release build for the Play Store

1. Create a release keystore once and keep it safe (lost key = lost updates).
2. Build the signed bundle: `./gradlew bundleRelease`
   → `android/app/build/outputs/bundle/release/app-release.aab`
3. Test the signed build on a real phone first: playback, folder picker
   ("On this device"), and background audio.
4. Upload the AAB to Play Console with screenshots (use the mobile layout),
   a short description, and the privacy policy URL.

## 3. Notes

- **Internet permission**: Capacitor's default template already includes it.
  Songs/videos stream from the internet, so playback needs a connection.
- **Media playback & notification**: the app runs a foreground media
  service with a media notification (artwork, title, Previous / Play /
  Pause / Next) usable from the lock screen and notification shade, so
  music keeps playing with the screen off. Notification buttons are
  forwarded to the web player by the built-in `HumSafarMedia` Capacitor
  plugin (`MediaPlaybackService.java`). On Android 13+ the notification
  permission is requested on first play; if denied, enable it in
  Settings → Apps → HumSafar → Notifications to see the controls.
- **Folder picker**: the "On this device" page uses the system file picker,
  which works inside the WebView unchanged.
- **Updates**: edit the web code, then `npm run build && npx cap sync android`
  and rebuild the APK/AAB. Always ship the same signing key for updates.
- **Icons**: replace `public/icon-512.png` with the final artwork and re-run
  `npx capacitor-assets generate` to produce every Android size.
- **Workspace hygiene**: `node_modules/`, `dist/`, `android/app/build/` and
  `*.apk` are git-ignored; the Android SDK/Gradle caches should live outside
  the repo (e.g. in a cache folder excluded from snapshots/backups).

## GitHub: web deploy, APK releases, update notice

- **Web (GitHub Pages)**: `.github/workflows/deploy.yml` builds on every
  push to `main` with `VITE_BASE=/HumSafar_Music_app/` (Pages serves the
  repo from that subfolder; local dev and the APK always use the root
  base — see `vite.config.ts`). In the repo settings, Pages must be set
  to "GitHub Actions". The site then lives at
  `https://shaikhvajib.github.io/HumSafar_Music_app/`.
- **Android APK**: push a tag like `v1.2` and
  `.github/workflows/build-apk.yml` builds the APK and publishes it on a
  GitHub Release as `HumSafar.apk` (manual runs from the Actions tab just
  produce a downloadable artifact).
- **Update notice in installed apps**: on startup the Android app fetches
  `public/version.json` from the live Pages site (raw GitHub as fallback).
  To announce a release: bump `latestBuild`/`latestVersion`/`apkUrl`/
  `message` in `public/version.json` AND `versionCode`/`versionName` in
  `android/app/build.gradle` to the same numbers, commit, then push the
  tag. Installed apps show the "A new version is available" notice on next
  open; dismissing it remembers that build on the device.
