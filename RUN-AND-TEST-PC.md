# SignStudio — run and test on your PC (Windows)

Source: GitHub `SKABDULAHMED8/SignStudio`, branch `work` plus local (not yet pushed) commits; final commit `1abd3e6`.
SignStudio runs fully in the browser. Nothing is uploaded; no account, API key or `.env` file is needed.

## 1. Install the required software

| Software | Version | Check in PowerShell |
|---|---|---|
| Node.js (includes npm) | 22 LTS recommended (20.19 or newer also works with the pinned Vite 7) | `node -v` and `npm -v` |
| Google Chrome or Edge | any current version | open it |
| Git, Python | **optional** — only for the secret scans in section 6 | `git --version`, `python --version` |

1. Download Node.js 22 LTS from https://nodejs.org and run the installer with the defaults.
2. Close and reopen PowerShell, then run `node -v`. It must print `v22.x.x` (or `v20.19+`).

## 2. Extract the ZIP

1. Save `SignStudio-work-1abd3e6.zip` somewhere with a short path, for example `D:\`.
2. Right-click the ZIP → **Extract All…** → extract to `D:\SignStudio-work`.
3. Do **not** run anything from inside the ZIP viewer. Extract first.
4. Open PowerShell in the folder that contains `package.json`:

```powershell
cd D:\SignStudio-work\SignStudio
dir package.json
```

## 3. Install dependencies

```powershell
npm ci
```

Takes 1–3 minutes. It installs the exact versions in `package-lock.json`.

## 4. Run the app

```powershell
npm run dev
```

Open **http://127.0.0.1:5173/SignStudio/** (the `/SignStudio/` part is required). Keep the terminal open. Stop with `Ctrl + C`.

## 5. Run the tests and the build

```powershell
npm run lint                       # expect: no output / 0 problems
npm test                           # expect: 100 tests, 100 pass, 0 fail
npm run build                      # expect: "built in ..." and a new dist\ folder
npx playwright install chromium    # once only, about 150 MB
npm run test:e2e                   # expect: 69 passed
```

Rules:
- Run `npm run build` **before** `npm run test:e2e`, and again after any source change. The browser tests use `dist`.
- To preview the production build by hand: `npm run preview`, then open **http://127.0.0.1:4173/SignStudio/**.
- Port 4173 must be free while `test:e2e` runs (stop any running `npm run preview`).

## 6. Optional: secret scans (needs a Git clone)

`npm run scan:secrets` and `npm run scan:secrets:history` read Git data, so they do not work from this ZIP. To run them:

```powershell
git clone https://github.com/SKABDULAHMED8/SignStudio.git
cd SignStudio
git checkout work
pip install detect-secrets==1.5.0
npm ci
npm run scan:secrets
npm run scan:secrets:history
```

## 7. Check the main tools by hand

Open http://127.0.0.1:5173/SignStudio/ and check:

1. **Home** — three cards (Signature Maker, PDF Editor, Image to PNG), menu with four items, skip link on first `Tab`.
2. **Signature Maker** (`#cleaner`) — choose a JPG/PNG/WEBP (max 24 MB) of handwriting on paper → **Process image** → move the sliders (the percentage label updates) → try Transparent / White / Dark preview → **Download transparent PNG**. **Clear workspace** resets it.
3. **Image to PNG** (menu → Image to PNG) — choose a photo with a flat background → remove background → refine with Erase / Restore brushes → undo / redo → crop, rotate, flip → export a transparent PNG. Max 24 MB and 8 megapixels. Background removal is flat-colour flood fill, not AI object detection; complex scenes need manual brushing.
4. **PDF Editor** (menu → PDF Editor) — choose a PDF (up to 99 MiB), then check the toolbar:
   - **Add photo** opens your file picker straight away; the photo appears on the page (select it to move, resize, rotate).
   - **Text**: click the page, type; **B** and **I** buttons make it bold or italic; open the Font family list in Properties — fonts are grouped Standard PDF, Handwritten, Display, Serif, Sans-serif, Monospace. Pick *Patrick Hand* or *Satisfy*: the text and the sample line above the list change at once.
   - **More tools** (three dots): Tick, Cross, **Bullet point**, **Cut-out photo** (opens Image to PNG inside the editor), **Signature Maker** (opens inside the editor, never a new tab; after cleaning, press **Use in PDF**).
   - **Place repeatedly**: tick it, choose Bullet point, click the page three times: three bullets. Untick it and a tool returns to Select after one use.
   - **Bullet lists**: select a bullet, in Text content press Enter: the next line starts with a bullet; Enter on an empty bullet ends the list.
   - **Signature**: draw with the mouse; pick Blue, Black, Green or Red pen (or the colour picker); **Use signature**.
   - Select an object and press `Delete`; **Export PDF**; open the exported file in a PDF viewer and confirm everything sits where the preview showed it. Text in a bundled font is exported as an image, so it is not selectable.
   - **Reload** (circular arrow) and **Convert another file** (top right) restart or switch to another PDF; both warn before discarding unsaved work.
5. **Error handling** — in the PDF Editor choose `tests\fixtures\password-protected.pdf` and `tests\fixtures\edit-restricted.pdf`, and a non-PDF file. Each must show a plain-language message; the editor stays usable.
6. **Navigation** — `#home`, `#cleaner`, `#pdf` links work and browser Back returns to Home.
7. **Small screen** — press `F12`, toggle the device toolbar, set width 390 px: all four menu items are visible and not clipped.
8. **Privacy** — F12 → Network: no file is sent anywhere. Application → Storage: nothing is saved.
9. **Unsaved work** — with a PDF edited, try reload or close: a warning appears.

Known limits: text in a bundled font, and text with characters the standard PDF fonts cannot encode (₹, Hindi), is exported as an image, so it is not selectable. Fonts are bundled only where the licence allows redistribution; see `THIRD-PARTY-FONTS.md`. Every tool also has **Reload tool** and **Convert another file** buttons.

## 8. Common problems and fixes

| Problem | Fix |
|---|---|
| `node` / `npm` is not recognised | Reinstall Node.js, close all PowerShell windows, open a new one. |
| `npm : File ... cannot be loaded because running scripts is disabled` | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, answer `Y`, retry. Or use Command Prompt (`cmd`). |
| Blank page or 404 at `http://127.0.0.1:5173/` | Use the full address with `/SignStudio/` at the end. |
| `Port 5173 is already in use` (or 4173) | Close the other terminal running the app, or end the `node.exe` process in Task Manager. Ports are fixed on purpose. |
| `npm ci` fails: engine or `EBADENGINE` warning | Install Node 22 LTS. |
| `npm ci` fails with network or `ETIMEDOUT` | Check internet or proxy: `npm config set proxy http://host:port` and `npm config set https-proxy http://host:port`. |
| `npm ci` says lock file and package.json are out of sync | You edited `package.json`. Re-extract the ZIP. |
| `Executable doesn't exist ... chromium` | Run `npx playwright install chromium`. |
| Browser tests fail on many tests right after a change | Run `npm run build` first. They test `dist`. |
| `test:e2e` fails with `port ... already used` | Stop `npm run preview` / `npm run dev`, retry. |
| Path-too-long errors on extract or install | Extract to a short path such as `D:\SignStudio-work`. |
| Antivirus deletes or blocks files | Add the folder to the exclusion list, or re-extract. |
| `scan:secrets` says `not a git repository` | Use the Git clone steps in section 6. |
| Everything works but the page looks stale | Hard refresh with `Ctrl + F5`. |
