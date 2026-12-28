# HumSafar on Android

The app is built as an installable web app first, then wrapped for the Play Store.

## 1. Installable PWA (works today, no Play Store needed)

- `public/manifest.webmanifest` — name, icons (192/512), theme colour, standalone display.
- `public/sw.js` — caches the app shell so the installed app opens instantly.
- `public/icon-*.png`, `public/apple-touch-icon.png` — app icons.
- The build is a single `dist/index.html` plus the files in `public/`.

Serve `dist/` over HTTPS. On an Android phone in Chrome: **⋮ → Install app**.
The app then launches full-screen from the home screen with the HumSafar icon.

## 2. Play Store app (Capacitor wrap)

When ready to publish, wrap the same build with Capacitor — no UI changes needed:

```bash
npm run build
npm i @capacitor/core @capacitor/android
npm i -D @capacitor/cli
npx cap init HumSafar com.humsafar.app --web-dir=dist
npx cap add android
npx cap sync
npx cap open android        # requires Android Studio + SDK
```

Then in Android Studio:

1. **Build → Generate Signed App Bundle** (create a release keystore and keep it safe).
2. Test the signed AAB on a real phone first: playback, folder picker
   ("On this device"), and background audio.
3. Upload the AAB to Play Console, add screenshots (use the mobile layout),
   a short description, and the privacy policy URL.

## 3. Notes for the Android build

- **Internet permission**: Capacitor's default template already includes it.
- **Media playback**: audio plays through the WebView; add a foreground
  media-session service later if songs should survive the screen locking
  while the app is fully closed.
- **Folder picker**: the "On this device" page uses the system file picker,
  which works inside the WebView unchanged.
- **Updates**: ship a new `dist/` and run `npx cap sync` before each release.
- **Icons**: replace `public/icon-512.png` with the final artwork and re-run
  `npx capacitor-assets generate` to produce every Android size.
