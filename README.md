# CsPracticeHub

A small Electron desktop app that acts as a launchpad for CS2 practice servers.

## Homepage

Two cards, each opening a site inside the app window:

- **XPlay.gg** &rarr; https://xplay.gg/
- **Cybershoke** &rarr; https://cybershoke.net/
- **Sign in with Steam** (top-right of the title bar) &rarr; https://steamcommunity.com/

AMOLED-black theme with purple tints, and a custom frameless title bar
(drag anywhere on it; minimize / maximize / close on the right, double-click the
logo to maximize).

While browsing, the top bar gives you home / back / forward / reload and an
"open in default browser" button.

## Run

```bash
npm install
npm start
```

## Build a Windows installer

```bash
npm run dist
```

## Icon

`build/icon.ico` is generated — no image editor or dependency involved.
`build/make-icon.js` renders the mark with signed-distance fields and writes the
PNG/ICO bytes directly. Tweak the colours or shapes in that file and re-run:

```bash
npm run icon
```

## Layout

```
src/
  main.js              # window + WebContentsView site browser, IPC handlers
  preload.js           # contextBridge API (window.hub)
  renderer/
    index.html         # top bar + homepage
    styles.css
    renderer.js        # card clicks, nav state
build/
  make-icon.js         # generates icon.ico + icon.png (npm run icon)
```

Add a site by dropping an entry into `SITES` in `src/main.js` and a matching
`.card` (with `data-site="<id>"`) in `src/renderer/index.html`.
