# SignStudio — Engineering Handoff

Prepared by Claude on 2026-11-29 (IST) for the next engineer (ChatGPT), so work can continue without loss of context.

## 1. Repository state

| Item | Value |
|---|---|
| Repository | `SKABDULAHMED8/SignStudio` |
| Branch | `feature/deployment-readiness` (created from `debug-package-integration` @ `3f0f72c80569446fe4b88d855f6a1556e191a22b`) |
| Code HEAD verified and pushed | `2d92a9204d671a74ac0de8acd425bbdaf2377455` |
| Remote check | `git ls-remote origin refs/heads/feature/deployment-readiness` → `2d92a9204d671a74ac0de8acd425bbdaf2377455` (matches local HEAD at push time) |
| Working tree at push | clean (`nothing to commit, working tree clean`) |
| `main` | untouched (`22064ea5365b199077a1c8e74c20a3dbb585937b`) |
| Deployment | none. `deploy.yml` is `workflow_dispatch` only and requires `Approve-Release`. No workflow triggers on pushes to this branch (`ci.yml`: main only; `debug.yml`: `debug/*`, `debug-package-integration`, PRs to main). |

**About this file's own commit:** this `HANDOFF.md` is committed *on top of* `2d92a92`, so the new HEAD SHA cannot be written inside this file. Check it with `git log -1 -- docs/HANDOFF.md`. Its parent must be `2d92a92`, and the commit should change only `docs/HANDOFF.md`. As of writing, that commit is **local only** and is pushed only if the user approves.

## 2. Last 5 commits

| SHA | Author (git) | Written by | Purpose |
|---|---|---|---|
| `2d92a92` | Claude | Claude | Fix PDF editor export so it matches the preview: new `src/pdf/coords.js` (visual page space → PDF space for /Rotate 0/90/180/270 and offset MediaBox), correct rotation direction, text baseline, fixed anchor labels, Delete key + "Delete object" button, signature cropped to ink, non-WinAnsi text (₹, Hindi) rasterised to PNG, render cancellation, debounced resize. Also corrects an upstream unit test (see §5). |
| `0fccd52` | Claude | Claude | Retarget readiness tests at the PDF editor (`pdf-editor.html`) after the user chose the new editor as the PDF tool; product-scope test now drives the editor. |
| `edd24d5` | Claude | Claude | Phase 1: failing acceptance tests written before the fixes (unit: coords, anchor labels, text export, SEO readiness; e2e: `readiness.spec.js`, fixtures). |
| `99895fd` | Claude | Claude | Tooling: ESLint 9.39.5 flat config + `lint` script, axe-core 4.10.2, detect-secrets scanning (`scripts/scan-secrets.mjs`, `.secrets.baseline`). |
| `3f0f72c` | SHAIK ABDUL AHMED | Not Claude (pushed from the user's account; the user reports earlier work came from ChatGPT — git cannot confirm the tool) | Restore PDF filler navigation and fix responsive zoom assertion. Note: this removed the only link to `pdf-editor.html`. |

**Authorship rule of thumb:** every commit authored `Claude <noreply@anthropic.com>` (`99895fd`…`2d92a92`) was written by Claude. Everything at or before `3f0f72c` is authored under the user's GitHub account and was **not** written by Claude in this session.

## 3. Verified results at `2d92a92` (exact, from this run)

Environment: Node v22.23.5, npm 10.9.9, Vite 7.3.8, Playwright 1.56.1 (Chromium), detect-secrets 1.5.0.

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | exit 0, 0 problems |
| Unit | `npm test` | 52 tests, **50 pass, 2 fail**, 0 skipped |
| Build | `npm run build` | exit 0; 205 modules; largest chunks: `pdf.worker` 2,139.22 kB, `pdf-renderer` 458.46 kB (138.62 kB gz), `pdf-writer` 434.90 kB (180.05 kB gz) |
| Browser | `npm run build && npx playwright test` | 27 tests, **15 pass, 12 fail** |
| Secret scan (files) | `npm run scan:secrets` | 113 files, no findings beyond `.secrets.baseline` |
| Secret scan (history) | `npm run scan:secrets:history` | 45 commits, 0 findings outside the 2 audited false positives |
| Dependencies | `npm audit` / `npm audit --omit=dev` | 0 vulnerabilities / 0 vulnerabilities |

gitleaks was **not** run here (user decision: detect-secrets in this environment; the user runs gitleaks locally before `Approve-Release`).

### Failing unit tests (2) — expected until Phase 4
1. `seo: FAQPage JSON-LD is valid and matches the FAQ shown on Home` — the FAQ isn't on Home yet and there's no FAQPage JSON-LD.
2. `seo: manifest lists a maskable icon and the file exists` — `public/site.webmanifest` has no `purpose: "maskable"` icon.

### Failing browser tests (12) — written first, still waiting on fixes
| # | Test | Cause / phase |
|---|---|---|
| 1 | product-scope › PDF editor creates a handwritten signature, places it and exports the signed PDF | Home `[data-open="pdf"]` still opens the old in-page filler, not `pdf-editor.html` (Phase 2) |
| 2 | readiness › mobile 390px › all three menu items visible and not clipped | nav clipping (Phase 3) |
| 3 | readiness › slider percentage label updates while dragging | `main.js` updates the label on `change` only; needs `input` (Phase 2) |
| 4 | readiness › cancelling the PNG save shows a cancelled message | `savePng` already returns `{method:'cancelled', message}`; `main.js` ignores it and always toasts "Transparent PNG export is ready." (Phase 2) |
| 5 | routes › `#pdf` opens the PDF editor | no hash routing (Phase 2) |
| 6 | routes › `#cleaner` opens the image cleaner directly | no hash routing (Phase 2) |
| 7 | routes › menu link opens the PDF editor and Back returns Home | nav items are buttons, no editor link (Phase 2) |
| 8 | routes › Back from cleaner returns Home, logo link goes Home | no history entries / hash (Phase 2) |
| 9 | axe › Home | `color-contrast` (serious) x9: tool card `span:nth-child(4)`, `.tool-action` (Phase 3) |
| 10 | axe › image cleaner | `color-contrast` x6: `#image-drop > p`, `.settings > .muted`, `.range small` (Phase 3) |
| 11 | axe › PDF editor (no document) | `color-contrast` x2: `#pdf-drop-zone > .eyebrow`, `.file-note` (Phase 3) |
| 12 | axe › PDF editor (document open) | `color-contrast` x7 (`small`, `#page-indicator`, `#workspace-hint`) + `scrollable-region-focusable` x1 on `#canvas-scroller` (Phase 3) |

Passing and must stay green: all 9 PDF-editor tests (cropped signature, Delete key, Delete button, ₹/Hindi export, preview-vs-export on unrotated / `/Rotate 90` / 30°-rotated object), editor logo link, both `pdf-editor.spec.js` tests, persistence/service-worker check, GitHub Pages base path, local PDF picker.

## 4. Work status

### Completed
- Phase 0 baseline; Phase 1 failing tests (both done).
- Tooling: lint, axe, detect-secrets with baseline (two audited false positives: PNG signature bytes in tests; the npm script name `scan:secrets`).
- Phase 2 (part): every PDF-editor correctness fix listed in commit `2d92a92`.

### Incomplete (in order)
1. **Phase 2 — Home integration (next task, see §6).**
2. Phase 2 — readable PDF load/export error messages; settle image types (`validate.js` allows heic/heif/avif, `main.js` allows jpeg/png/webp. Plan: use `validateImageFile` and limit it to jpeg/png/webp, because browsers can't decode HEIC).
3. Phase 3 — UI/accessibility on both pages: mobile nav at 375–390px, WCAG AA contrast tokens, `:focus-visible`, skip link, header/main/footer landmarks (no `aside` inside `main` for settings / inspector / page rail), `aria-current`, labelled settings panel, `tabindex="0"` + label on `#canvas-scroller`, an editor h1 when a document is open, full keyboard workflow.
4. Phase 4 — SEO/GEO/AEO and branding: FAQPage JSON-LD matching the Home FAQ; author placeholder `[AUTHOR NAME - to be confirmed by user]`; one h1 + logical h2s; expanded `llms.txt`; maskable icon in `site.webmanifest` (paths under `/SignStudio/`); sitemap date from build date (loosen `seo-assets.test.js`) and add `pdf-editor.html`; editor meta/canonical/OG; **two-tier icon set from the user's new logo** (simple vector mark in the new colours for 16–48px; document-and-pen emblem without text for 180/192/512 + maskable; logo in header; new 1200×630 share image; fix the `public/brand/signstudio-emblem.png` crop, which has swoosh/text remnants at the bottom; decide whether to keep `social-preview.jpg`). The logo source is a user attachment (1254×1254 transparent PNG) and isn't in the repo yet. Ask the user for it.
5. Cleanup (defaults): after a reference search, delete `src/ui/dialogs.js`, `src/ui/nav.js`, the six legacy CSS files (`components`, `layout`, `polish`, `responsive`, `reset`, `themes`), and, after Home integration, `src/pdf/simple-pdf-filler.js` and `src/signature/signature-pad.js` if nothing else uses them. Move the root debug notes (`DEBUG-*.md` etc.) to `docs/archive/`.
6. Phase 5 — README: purpose, local run, tests, privacy model, limits (non-Latin PDF text is exported as an image and is not selectable), deployment gate.
7. Phase 6 — full verification: screenshots, bundle size, secret scans, HTTP 200 at `/SignStudio/`, zero console errors; final line "Ready for review, awaiting Approve-Release" or "Not ready: […]".

### Known bugs (open)
- Home → PDF still opens the retired in-page filler; `pdf-editor.html` is reachable only by direct URL.
- PNG save always reports success, even when the user cancels.
- Slider % label lags until the thumb is released.
- No hash routes, so the browser Back button leaves the app.
- Contrast failures listed in §3; `#canvas-scroller` not keyboard-focusable.
- Image type lists disagree (`validate.js` vs `main.js`).

## 5. Things to be aware of
- **Upstream test corrected (not weakened):** `tests/unit/editor-engine.test.js` — the bottom-right resize expectations now use anchor `[240,200]` and position `[170,200]`. The old values encoded the flipped anchor-label bug (in y-up space "top" is `y + height`). Covered by `tests/unit/editor-anchor-labels.test.js`.
- **Coordinate model** (`src/pdf/coords.js`): objects live in *visual page space* (PDF points, origin at the visual bottom-left, y up, after `/Rotate`). The preview rotates clockwise on screen; pdf-lib rotates anticlockwise, so `exportRotation = normalise(pageRotation − itemRotation)`. First text baseline = `min(height, fontSize)` below the top of the box; line height 1.2. Preview and export both go through this module, so don't add a separate conversion path.
- `exportPdf` takes a `rasterizeText` option. Text that isn't WinAnsi is drawn as a PNG. Without a rasterizer it throws a plain-language error that doesn't mention "WinAnsi".

## 6. Exact next task — Phase 2 Home integration

Goal: make `pdf-editor.html` the PDF tool, reachable from Home and the menu, with working hash routes.

1. `index.html`
   - Main nav (`aria-label` containing "main") → 3 **links**: `#home`, `#cleaner` (text includes "Image"), `pdf-editor.html` (text includes "PDF").
   - Home tool cards → anchors that keep `data-open="cleaner"` (href `#cleaner`) and `data-open="pdf"` (href `pdf-editor.html`, labelled "PDF Editor").
   - Remove the old PDF panel and `signature-dialog`; move the FAQ (4 Q&As) onto Home.
   - Logo is a link named "SignStudio" pointing at `./` / `#home`.
2. `src/main.js`
   - Remove the `PdfFiller` / `createSignaturePad` imports and code.
   - Routing: show a view from `location.hash` on load and on `hashchange`; `#pdf` → `location.replace('pdf-editor.html')`; unknown or empty → home.
   - Threshold/size sliders: update the `%` label on `input`, keep processing on `change`.
   - Download: toast `result.message` from `savePng` (it already returns a cancelled message on `AbortError`).
   - Use `validateImageFile` from `src/signature/validate.js` instead of the duplicate check.
3. `tests/unit/privacy-boundaries.test.js` — file list: remove `simple-pdf-filler`, add `src/pdf/editor.js` and `src/pdf/coords.js`.
4. Then delete `src/pdf/simple-pdf-filler.js` and `src/signature/signature-pad.js` if `grep -rn` finds no other users.

Tests this should turn green: browser #1, #3–#8 in §3. Must stay green: `signstudio-debug` "PDF input remains a local file picker" (clicks `[data-open="pdf"]`, then expects label `/choose pdf/i` with `accept="application/pdf,.pdf"`; the editor's "Choose a PDF document" input satisfies this), and `[data-open]` cards visible on Home.

Files to inspect first: `index.html`, `src/main.js`, `src/signature/export-png.js`, `src/signature/validate.js`, `src/platform/file-io.js`, `src/pdf/simple-pdf-filler.js`, `src/signature/signature-pad.js`, `tests/unit/privacy-boundaries.test.js`, `tests/e2e/readiness.spec.js`, `tests/e2e/product-scope.spec.js`, `tests/e2e/signstudio-debug.spec.js`, `pdf-editor.html`, `vite.config.js`.

## 7. Commands and environment

```bash
npm ci                         # install exact versions
npm run lint                   # ESLint (recommended rules)
npm test                       # node:test unit tests (tests/unit)
npm run build                  # Vite build (base /SignStudio/, inputs index.html + pdf-editor.html)
npx playwright install chromium   # once, locally
npm run test:e2e               # Playwright; web server serves dist at /SignStudio/
pip install detect-secrets==1.5.0
npm run scan:secrets           # tracked + untracked files vs .secrets.baseline
npm run scan:secrets:history   # every commit's added lines
```

- Windows (`D:\SignStudio`): same npm scripts. Run `scan:secrets` after `pip install detect-secrets==1.5.0` (needs `detect-secrets-hook` on PATH). Run gitleaks before `Approve-Release`, as the user plans.
- Playwright config: keep any local browser-path override **outside the repo** (spec rule). The repo `playwright.config.*` is unchanged.

## 8. Hard rules still in force
- No deploy, publish, Pages settings or releases; deployment waits for `Approve-Release`.
- Never touch `main`; no force-push; no merge. Push only with the user's approval.
- No persistence (IndexedDB, localStorage, sessionStorage, cookies), no uploads, no file/signature data in URLs, no CSP unless asked, no saved-signature library, passwords or backups.
- Secret scan before every commit and on history. Never print or commit secrets.
- Small logical commits, tests separate from fixes. Fix causes, not tests (say so if a test is wrong).
- Stop and ask on credentials, pushes, decisions outside the defaults, or a fix that fails after 3 attempts.

## 9. Uncommitted changes
None at `2d92a92` (`git status`: clean). The only change after that is this file, committed locally as described in §1.
