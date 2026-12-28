# Checks for HumSafar

These scripts drive the app in a real browser and check that everything works.

They need Playwright, which is not part of the app:

```bash
npm i -D playwright && npx playwright install chromium
npm run dev            # in another terminal
node test/smoke.mjs    # categories, singer filter, twenty-at-a-time loading, the Quran, playback, settings
node test/prefs.mjs    # showing and hiding categories, child categories and the Gujarati name
node test/local.mjs    # loading a folder from the device and playing it
node test/appui.mjs    # the app shell: tabs, Listen Now, Library, Search, Now Playing, PWA files
node test/tabs.mjs     # bottom tab bar stays tappable while the mini player is showing
node test/audio.mjs    # radio and chart playback
node test/shots.mjs    # writes screenshots of the new pages into test/
```

`prefs.mjs` checks that a hidden category stays hidden after a reload, that the
Gujarati name can be switched on and off, and that a child category (Bayan,
Naat & Qawwali, Quran: 30 parts, Random ayat) can be switched off from the
gear button at the top right of its category.

Note: this sandbox's Chromium has no AAC support and YouTube refuses to play
any embedded video from this address, so the YouTube player itself cannot be
heard here. The playback path is checked with a WAV file from the device
instead, which the app starts from its own play button.
