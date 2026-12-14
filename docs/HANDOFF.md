# SignStudio — Engineering Handoff

| Field | Value |
|---|---|
| **Status** | FREE |
| **Lock holder** | None (released by Claude, 2026-12-07) |
| Repository | `SKABDULAHMED8/SignStudio` |
| Branch | `work` |
| Verified code HEAD | `73309d25e8467170a74dc656a3692f3a5445dbc4` (verified application code; this handoff update follows it) |
| Current phase | Owner-requested tool settings, PDF photo integration and UX rules complete on `work`; full GitHub Actions verification passed. Awaiting owner review and `Approve-Release` |
| `main` | untouched, at `8fe31a88065643ad36d7bd3cb274a4e9631bb313` ("Initial commit", LICENSE only; corrected 2026-12-07: the earlier SHA `22064ea…` is not in the repository) |
| Deployment | none (`deploy.yml` is manual `workflow_dispatch` + `Approve-Release` only) |

**Rules:** read [`AI_RULES.md`](../AI_RULES.md) (repository root) first. It defines the lock protocol and all working rules, and points back to this file, `docs/HANDOFF.md`.

**About this file's own commit:** this file is committed on top of the code baseline, so it can't contain its own SHA. Check with `git log -1 -- docs/HANDOFF.md`: its parent must be the prior handoff commit, and it must change only this file.

## Log (append-only, newest last)

- **2026-12-05 · ChatGPT — owner-assigned PDF editor usability and typography task.** Took the single-writer lock from FREE on `work`. Scope: fix direct photo insertion discoverability, add compact overflow tool grouping and repeatable mark placement (including bullet marks), keep signature drawing in the PDF tab with ink palette, add properly licensed handwritten font choices with output-preview parity, improve tool action/reload/navigation controls and local icons. Use only fonts with verified app-redistribution rights from the supplied archive. Preserve browser-memory-only processing. No push, deployment, release, PR, merge, `main` or rule changes. Tests first; append exact verification and release the lock before stopping.
- **2026-12-02 · ChatGPT — owner-assigned UI cleanup.** Took the lock from FREE for the SignStudio Home-screen unslop task on `work`. User supplied the current Home screenshot and requested use of `heydamir/unslop` as the design review guide. Scope: Home landing surface and shared brand treatment only; preserve tool behavior and local-only processing. No deployment or `main` changes.


- **2026-11-29 · Claude** — Handoff created at code HEAD `2d92a92` (commit `953c6dc`, pushed with user approval). Unit 50/2, browser 15/12, lint 0, build ok.
- **2026-11-29 · ChatGPT** (reported by the user, not committed by ChatGPT) — Verified remote HEAD `953c6dc` with parent `2d92a92`; reviewed source only; ran no tests; no file changes. Noted that Phase 2 was not on the remote and that lock fields were missing.
- **2026-11-29 07:45 IST · Claude** — Took the lock (Status was FREE according to the user's snapshot; the repo had no lock field yet). Committed Phase 2 Home integration as `97b613e` (tests) and `fce5196` (fixes). Full suite on `fce5196` after `npm ci` and a clean build: lint 0 problems; unit **53 total, 51 pass, 2 fail**; browser **27 total, 22 pass, 5 fail**; build ok; secret scans clean; `npm audit` 0. All Phase 2 tests pass. Phase 2 is not DONE because readable PDF error messages are still open. Released the lock: Status FREE.
- **2026-11-29 07:50 IST · Claude** — Took the lock to push (user approved the push). Added `AI_RULES.md` (`91c7fc9`) with the owner's master rules, pointing to `docs/HANDOFF.md`. Pushed `97b613e`, `fce5196`, `41160c7` and `91c7fc9` fast-forward from `953c6dc` (no force, no rewrite). `git ls-remote` confirms `feature/deployment-readiness` = `91c7fc9fad5fe8fc0455dc31e9807d6da5608ce0`, matching the last pushed commit; `main` unchanged. **GitHub Actions for `91c7fc9`: has not run — 0 workflow runs, 0 check runs** (no workflow triggers on pushes to this branch). Test results are the local run recorded above for `fce5196` (unit 51/2, browser 22/5); the pushed commits after it change only documentation. The lock was not visible on GitHub during the push, because `41160c7` already recorded FREE and history isn't rewritten. Released the lock after this entry: Status FREE. Phase 2 remains IN PROGRESS.
- **2026-11-29 07:50 IST · Claude** — Pushed `d4f9430` (handoff only, under the user's standing approval); GitHub showed `d4f9430a318e8db087b0b143a49d28451ecafbab`.
- **2026-11-29 07:52 IST · Claude** — Status was FREE on GitHub. Took the lock for the Phase 2 task "readable PDF error messages" (see §3 item 1).
- **2026-11-29 08:04 IST · ChatGPT** — The owner explicitly authorized ChatGPT and Claude to share SignStudio development tasks through this handoff. Claude's lock was transferred to ChatGPT because Claude's session was unavailable; no concurrent edit is authorized. ChatGPT now owns only Phase 2 readable PDF errors. Deployment, PR creation/merge to `main`, and other high-risk actions remain gated by the owner's approval.
- **2026-11-29 12:14 IST · Claude — owner-authorized transfer.** The owner transferred the lock from ChatGPT to Claude, effective immediately. Prior holder: ChatGPT. New holder: Claude. Reason: the owner assigned Claude to finish the Phase 2 PDF error-handling gaps and continue the deployment-readiness work (Phases 3–6). The owner also set **joint sequential mode**: there is no lock contest between the two AIs. One AI runs at a time and the other waits until that run finishes. If Claude hits its usage limit mid-run, ChatGPT continues from the last pushed state; when Claude resumes, it first checks this handoff and the branch, then continues from there. Evidence accepted for `c780101` (Claude's local run, no CI): lint 0; unit 53 total, 51 pass, 2 fail; browser 30 total, 25 pass, 5 fail; PDF editor spec 5/5; secret scans clean (113 files; 56 commits); `npm audit` 0. GitHub Actions has not run for `c780101`. Phase 2 remains IN PROGRESS.

- **2026-11-29 22:30 IST · Claude** — Finished the run. Local commits on top of pushed `67e31e0` (not pushed; they change code/tests, so they need the owner's approval): `6be5f61` PDF error tests; `ff0d670` plain-language PDF errors (Phase 2); `e4a7d23` retired CSS removed; `4f25758` a11y tests; `11ce8fa` a11y fixes (contrast, mobile nav, landmarks, skip link, labelled regions; Phase 3); `e2d1371` Phase 4 tests; `4e7b188` SEO metadata fixes, plus deletion of `src/ui/dialogs.js`, `src/ui/nav.js`, six legacy CSS files, `public/brand/`, `public/icons/` and the move of nine debug notes to `docs/archive/` (these deletions landed in this commit, not a separate one); `93931ab` new icons, favicon.ico (16/32/48), maskable and Apple icons, 1200x630 share image, `social-preview.jpg` removed; `1c0d76c` README (Phase 5). **Verified on `1c0d76c` after `npm ci` and a clean `npm run build`:** ESLint 0 problems; unit **73 total, 73 pass, 0 fail**; Playwright **45 total, 45 pass, 0 fail** (Chromium, axe on 4 views plus mobile 390); `scan:secrets` exit 0 (98 files); `scan:secrets:history` exit 0 (66 commits, 0 findings); `npm audit` 0 vulnerabilities; persistence grep (`localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `serviceWorker`) in `src`, `index.html`, `pdf-editor.html`: no matches. GitHub Actions: no workflow triggers on this branch (0 runs, last checked at `c780101`; not re-checked for `1c0d76c` since it is unpushed). Test notes: (1) one debug test regex retargeted to `/choose (a )?pdf/i` to match the editor label; (2) a proposed "single h1 in page source" test was dropped before commit because it conflicts with one visible h1 per view; the a11y spec checks one visible h1 per view instead; (3) `seo-assets` lastmod check loosened to any `YYYY-MM-DD` because the build now stamps the date; no test was deleted to get green. Known gaps: author/publisher is the placeholder `[AUTHOR NAME - to be confirmed by user]`; the share image is 409,248 bytes, just under the 400 KB test limit; the favicon is a simplified drawn mark, not the full logo; base `main` untouched, no deploy. Lock released: Status FREE.

- **2026-11-29 22:41 IST · Claude** — Owner approved the push ("approve push"). Pushed `6be5f61`..`d57b1fa` fast-forward from `67e31e0` (no force, no rewrite). `git ls-remote` confirms `feature/deployment-readiness` = `d57b1fa035a747e65667ae27657d57e6d675f28c`, equal to local HEAD; `main` unchanged at `22064ea5365b199077a1c8e74c20a3dbb585937b`. **GitHub Actions for `d57b1fa`: 0 workflow runs** (no workflow triggers on this branch), so CI has not verified these commits; the test results are the local run recorded above for `1c0d76c`. No merge, deploy or release. Lock: FREE.

## 1. Last commits

| SHA | Written by | Purpose |
|---|---|---|
| `fce5196` | Claude | Phase 2 fixes: Home menu and tool cards become links; the PDF card opens `pdf-editor.html`; old in-page filler panel and its signature dialog removed; FAQ moved to Home; hash routes `#home`, `#cleaner`, `#pdf` (replaces the URL with the editor) with working Back and logo link, and `aria-current="page"`; slider labels on `input`; PNG save shows `savePng`'s message (incl. "Save cancelled"); image checks via `validateImageFile`; editor signature dialog gets an accessible name; `simple-pdf-filler.js` and `signature-pad.js` deleted (no other users). |
| `97b613e` | Claude | Phase 2 test changes (see §4 for why each is a retarget, not a weakening). |
| `953c6dc` | Claude | Previous version of this handoff. |
| `2d92a92` | Claude | PDF editor export fixes (`src/pdf/coords.js`, rotation, text baseline, anchors, Delete key/button, cropped signature, ₹/Hindi as image). |
| `0fccd52` | Claude | Readiness tests retargeted at the PDF editor. |
| `edd24d5` | Claude | Phase 1 failing tests. |
| `99895fd` | Claude | ESLint, axe-core, detect-secrets tooling. |
| `3f0f72c` and older | Not Claude (user's GitHub account; the user reports earlier work came from ChatGPT; git can't confirm which tool) | Upstream `debug-package-integration`. |

## 2. Verified results at `fce5196` (exact)

Environment: Node v22.23.5, npm 10.9.9, Vite 7.3.8, Playwright 1.56.1 (Chromium), detect-secrets 1.5.0. Fresh `npm ci`, `dist` deleted before the build.

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | 0 problems |
| Unit | `npm test` | 53 tests: **51 pass, 2 fail**, 0 skipped |
| Build | `npm run build` | success |
| Browser | `npm run build && npx playwright test` | 27 tests: **22 pass, 5 fail** |
| Secret scan (files) | `npm run scan:secrets` | 112 files, no findings beyond `.secrets.baseline` |
| Secret scan (history) | `npm run scan:secrets:history` | 48 commits, 0 findings outside the 2 audited false positives |
| Dependencies | `npm audit` | 0 vulnerabilities |
| Persistence search | `grep -rnE "localStorage\|sessionStorage\|indexedDB\|document\.cookie\|serviceWorker\|caches\.open\|sendBeacon\|XMLHttpRequest\|fetch\(" src index.html pdf-editor.html` | no matches |

### Failing tests (7), none belonging to Phase 2

| Test | Phase | Cause |
|---|---|---|
| unit · `seo: FAQPage JSON-LD is valid and matches the FAQ shown on Home` | 4 | The FAQ is now on Home, but there is no FAQPage JSON-LD yet |
| unit · `seo: manifest lists a maskable icon and the file exists` | 4 | `public/site.webmanifest` has no `purpose: "maskable"` icon |
| browser · mobile 390 px › all three menu items visible and not clipped | 3 | Menu clipped on narrow screens |
| browser · axe › Home | 3 | `color-contrast` (serious) x13: tool card description `span:nth-child(4)`, `.tool-action`, FAQ / privacy-note text (count rose from 9 because the FAQ moved to Home; same colours) |
| browser · axe › image cleaner | 3 | `color-contrast` x6: `#image-drop > p`, `.muted`, `.range small` |
| browser · axe › PDF editor (no document) | 3 | `color-contrast` x2: `#pdf-drop-zone > .eyebrow`, `.file-note` |
| browser · axe › PDF editor (document open) | 3 | `color-contrast` x7 (`small`, `#page-indicator`, `#workspace-hint`) and `scrollable-region-focusable` x1 on `#canvas-scroller` |

Passing (22) includes every Phase 2 test: `#pdf` route, `#cleaner` route, menu link → editor → Back → Home, cleaner Back and logo link, editor logo link, slider label while dragging, save-cancelled message, the product-scope signature-and-export test, and all 9 PDF editor accuracy tests.

## 3. Work status

### Done
- Phase 0 baseline, Phase 1 failing tests, tooling.
- Phase 2: PDF editor export fixes (`2d92a92`) and Home integration (`97b613e`, `fce5196`).

### Remaining (in order)
1. **Phase 2 — readable PDF errors (active task).** In `src/pdf/editor.js`, around `openFile` (~line 451) and the export handler (~line 513), show plain-language messages for a corrupt or password-protected PDF, a file that is too large (the retired filler enforced 40 MB; the editor has no size limit — decide whether to add one), and an export failure. Add tests first (e2e: a non-PDF file and a corrupt PDF show a readable toast, and the editor stays usable). Then Phase 2 can be marked DONE.
2. Phase 2 tidy-up: remove CSS rules in `styles/app.css` that only served the retired filler (`.pdf-start`, `.pdf-layout`, `.pdf-preview*`, `.pdf-canvas-wrap`, `.pdf-sidebar`, `.pdf-fields`, `.pdf-field`, `.pdf-edit`, `.mark-tools`, `.pdf-final`, `.signature-canvas`, `.signature-actions`; keep anything `pdf-editor.html` uses — check first, since `.signature-dialog` exists in both pages' markup).
3. Phase 3 — UI/accessibility (the 5 browser failures above): mobile nav at 375–390 px, WCAG AA contrast tokens, skip link, landmarks (no `aside` inside `main`), labelled settings panel, `tabindex="0"` and a label on `#canvas-scroller`, an editor h1 when a document is open, keyboard workflow.
4. Phase 4 — SEO/GEO/AEO and branding: FAQPage JSON-LD matching the Home FAQ; author placeholder `[AUTHOR NAME - to be confirmed by user]`; one h1 per page; expanded `llms.txt`; maskable icon; sitemap date from build date and `pdf-editor.html` added; editor meta/canonical/OG; JSON-LD wording "PDF Editor"; two-tier icon set from the user's new logo (the logo file isn't in the repo yet; ask the user for it).
5. Cleanup defaults: delete `src/ui/dialogs.js`, `src/ui/nav.js` and the six legacy CSS files (`components`, `layout`, `polish`, `responsive`, `reset`, `themes`) after a reference search; move the root debug notes to `docs/archive/`.
6. Phase 5 README; Phase 6 full verification and the final readiness line.

## 4. Test changes in `97b613e` (for review)
- `tests/unit/privacy-boundaries.test.js`: Home must say "PDF Editor" (was "PDF Filler") and link to `./pdf-editor.html`. "Create handwritten signature" is now asserted on `pdf-editor.html`, where the dialog lives. `src/pdf/editor.js` and `src/pdf/coords.js` replace the deleted modules in the storage/upload scan, and the deleted modules are asserted absent. This follows the owner's decision to make the editor the PDF tool.
- `tests/unit/validation.test.js`: new test — JPG, PNG and WEBP accepted; HEIC, HEIF and AVIF rejected with a message naming JPG, PNG or WEBP.
- `tests/e2e/signstudio-debug.spec.js`: `/choose pdf/i` → `/choose (a )?pdf/i`. The old pattern matched the retired filler's "Choose PDF" input. The editor's own tests (`pdf-editor.spec.js`, `product-scope.spec.js`) require the label "Choose a PDF document", and no readable label fits both patterns. The assertion that matters (`accept="application/pdf,.pdf"`) is unchanged.
- Earlier correction (in `2d92a92`): `tests/unit/editor-engine.test.js` bottom-right resize expectations now `[240,200]` / `[170,200]`. The old values encoded the flipped anchor-label bug.

## 5. Technical notes
- **Coordinate model** (`src/pdf/coords.js`): objects live in visual page space (PDF points, origin at the visual bottom-left, y up, after `/Rotate`). Preview and export both go through this module; don't add a second conversion path. `exportRotation = normalise(pageRotation − itemRotation)`. First text baseline = `min(height, fontSize)` below the box top; line height 1.2. Text that isn't WinAnsi is drawn as a PNG via the `rasterizeText` option.
- **Routing** (`src/main.js`): `route()` runs on load and on `hashchange`; unknown hashes show Home; `#pdf` uses `location.replace('pdf-editor.html')`, so Back doesn't loop.
- **Image types**: `src/signature/validate.js` is the single check (JPG, PNG, WEBP, ≤ 24 MB); the input's `accept` matches.

## 6. Commands and environment

```bash
npm ci
npm run lint
npm test
npm run build
npx playwright install chromium   # once
npm run test:e2e                  # serves dist at /SignStudio/; rebuild after every source change
pip install detect-secrets==1.5.0
npm run scan:secrets
npm run scan:secrets:history
```

- **Always rebuild before browser tests.** They run against `dist`, so a stale build gives false failures.
- Windows checkout (`D:\SignStudio`): same scripts. The user runs gitleaks there before `Approve-Release`.
- Keep any local Playwright browser-path override outside the repository.

## 7. Hard rules still in force
- No deploy, publish, Pages settings or releases; deployment waits for `Approve-Release`.
- Never touch `main`; no force-push; no merge. Push only with the user's approval.
- No persistence, no uploads, no file or signature data in URLs, no CSP unless asked, no saved-signature library, passwords or backups.
- Secret scan before each commit and on history; never print or commit secrets.
- Small logical commits, tests separate from fixes. Fix causes, not tests (say so when a test is wrong).
- Stop and ask on credentials, pushes, decisions outside the defaults, or a fix that fails after 3 attempts.

## 8. Uncommitted changes
None at `1c0d76c` (`git status` clean). The only later change is this file.

- **2026-12-01 · ChatGPT** — Owner-directed task started on the new `work` branch, created from `feature/deployment-readiness` at `990b5f7`. Took the single-writer lock. Scope: PDF editor object-list dropdown/scroll behavior; Photo tools with corrected signature extraction and a third transparent PNG editor; PDF fonts; favicon/logo checks; 60–99 MB PDF size policy; unsaved-work navigation guard with export/reload/cancel actions. No persistence, uploads, deployment, merge, or changes to `main`. Tests must be added before behavior changes. Lock: ChatGPT.

- **2026-12-01 · ChatGPT — Completed on `work`** — Added the collapsible “Added to this PDF” inspector list with independent scroll and newest-first selection; added Photo tools links and same-origin transparent-PNG handoff; renamed Image Background Cleaner to Signature Maker and enabled auto ink detection that preserves black/coloured ink; added Image to PNG with edge-connected flat-background removal, tolerance/feather, erase/restore/draw brushes, undo/redo and transparent PNG export; restricted PDF text fonts to embedded Base-14 Helvetica, Times Roman and Courier; raised the PDF file cap from 40 MiB to 99 MiB; added in-app export/reload/close/back warning controls plus the native browser `beforeunload` warning; updated icon references, canonical metadata, sitemap and public tool descriptions. Updated CI to run on `work` and pinned to Ubuntu 24.04 for the repository's Playwright version. **Verification:** GitHub Actions run `46500688354` passed in full: dependency install, unit suite, production build, Chromium install and Playwright E2E. Local static checks also passed (50 JavaScript syntax files; available node unit subset 81/81). No merge, PR or deployment was performed; `main` remains untouched. **Known boundaries:** Image to PNG uses local edge-connected flat-colour segmentation, not semantic AI object recognition; complex scenes need manual correction. Browser tab close and toolbar reload use the browser's native generic confirmation; custom Export / No thanks / Cancel choices are available for in-app reload, close and Back. The PDF editor exposes Base-14 fonts only; no remote font downloads were introduced. Lock released.

- **2026-12-02 · ChatGPT — Final package verification** — Confirmed branch `work` at handoff commit `eeb4f461a3218250cc89d3781621366e00974bc1`; application code commit `dd0fd2d141229ae021281a93fe2e20aaaeb0f176` passed GitHub Actions run `46500688354`: npm install, 81 unit tests, Vite production build, Playwright Chromium install and **53/53 E2E tests**. No merge, PR or deployment. `main` untouched. Lock released.


## 2026-12-04 — Current implementation checkpoint

- **Owner request:** complete missing image-tool adjustments and palettes, improve functional UI/UX, correct partial workflows, apply Unslop / Taste / Arena principles, and keep the engineering rules, changelog and handoff in the repository.
- **Branch / lock:** `work`; ChatGPT retains the single-writer lock for this task. `main` remains unchanged. No PR, merge, release or deployment is part of this task.
- **Test-first record:** commit `8132cb57be82657679e41d899d11b05a64b9912f` adds transform/history unit tests and photo-editor interaction coverage before the implementation. Its CI failure was expected at that stage because the new processing modules and controls did not yet exist.
- **Implementation scope:** crop / rotate / flip use pixel transforms; the Image to PNG editor exposes brush opacity, colour presets, preview backgrounds and linked top/sidebar brush controls; undo/redo uses a 64 MiB byte budget; PDF object and signature ink palettes use presets plus custom colour; the PDF Editor opens Image to PNG in an embedded dialog and accepts the generated PNG; Home labels/navigation and duplicate information are cleaned up.
- **Algorithm boundary:** automatic background removal is edge-connected colour flood fill. It does not identify or segment people, faces, clothing, hair or objects. No LLM or semantic segmentation model is included. Do not describe this release as AI background removal.
- **Privacy:** image and PDF processing remains browser-memory-only. No image uploads or persistent storage were added.
- **CI status:** the pending checkpoint was superseded by the final successful run recorded in the 2026-12-04 log entry below.
- **Known trade-off:** the 64 MiB history cap means fewer undo states for larger images. Image to PNG remains limited to 24 MB and 8 megapixels.


- **2026-12-04 · ChatGPT — completed owner-assigned tool and UX corrections on `work`.** Verified code HEAD: `73309d25e8467170a74dc656a3692f3a5445dbc4`. Added pixel-based crop / rotate / flip operations, brush opacity and linked brush controls, ink presets and custom colour, preview backgrounds, byte-bounded undo/redo, PDF object and signature ink palettes, and an embedded Image to PNG editor with same-origin PNG hand-off to the active PDF. Refined Home hierarchy / navigation and added `docs/UX-RULESET.md`, `docs/CHANGELOG.md`, and updated `README.md` / `DEVELOPMENT.md`. The ruleset records Unslop attribution and relevant Taste / Arena principles, accessibility, product truth, privacy and reusable processing boundaries. Corrected the secret scan wrapper to use a temporary baseline and avoid mutating the checked-in baseline during CI.
  **Exact GitHub Actions verification:** run [`47402096786`](https://github.com/SKABDULAHMED8/SignStudio/actions/runs/47402096786) on commit `73309d25e8467170a74dc656a3692f3a5445dbc4` completed successfully. ESLint: passed. Unit tests: **93 passed, 0 failed**. Production build: passed. Working-tree secret scan: passed. Secret history scan: passed. `npm audit --omit=dev`: passed. Playwright Chromium: **55 passed, 0 failed**. The browser suite included photo transforms / crop / undo-redo, PDF colour presets, the embedded photo-to-PDF round trip, mobile navigation and accessibility checks. No new image uploads or persistent browser storage were added. No merge, PR, release or deployment; `main` remains untouched.
  **Known functional boundary:** automatic Image to PNG background removal remains edge-connected colour flood fill. It does not identify faces, people, clothing, hair or semantic objects. No LLM or semantic-segmentation model is included; do not describe this as AI background removal. The tool is capped at 24 MB / 8 megapixels with a 64 MiB undo-history budget.
  **Lock released:** Status FREE; Lock holder None.

- **2026-12-06 · Claude — owner-authorized lock transfer.** The owner (SHAIK ABDUL AHMED) transferred the `work` lock from ChatGPT to Claude, effective immediately, in the Claude chat. Prior holder: ChatGPT (lock taken 2026-12-05 17:35 IST; no code commit followed it). New holder: Claude. Reason: the owner supplied `90672180-handwritten-canvas-fonts.zip` to Claude and asked Claude to continue the same task. Task (unchanged scope of the 2026-12-05 entry): direct photo insertion in the PDF Editor, overflow tool grouping, repeatable and bullet marks, signature drawing inside the PDF tab with a pen-colour palette, categorized fonts bundled only where redistribution is licensed (OFL / Apache-2.0), SVG icons, reload and convert-another-file controls in every tool, responsive UI. This is a transfer, not permission for parallel edits. No push, deploy, release, PR, merge, `main` or rule changes. Tests first. A prior local-only review commit is kept on branch `review-handoff-fix` and is not pushed.

- **2026-12-07 · Claude — PDF editor usability task complete locally; lock released (Status: FREE).** Commits (local, **not pushed**): `2f89cdf` tests first, `33f053b` implementation. Delivered: **Add photo** opens the file picker directly (Cut-out photo and Signature Maker open in dialogs inside the PDF tab, so the PDF session is never left); **More tools** dropdown (Tick, Cross, Bullet point, Cut-out photo, Signature Maker) with keyboard and Escape support; **Place repeatedly** toggle; bullet lists (Enter continues the list, Enter on an empty bullet ends it); **20 bundled fonts** grouped Standard PDF / Handwritten / Display / Serif / Sans-serif / Monospace, converted to WOFF2 in `public/fonts/`, loaded on demand, exported as an image (so that text is not selectable); **Blue, Black, Green, Red ink** in the signature pad; inline SVG icons; **Reload tool** and **Convert another file** in the PDF Editor, Signature Maker and Image to PNG; Signature Maker has **Use in PDF** when opened from the editor. Fonts: only OFL-1.1 / Apache-2.0 fonts with licence files are bundled (`THIRD-PARTY-FONTS.md`); Agamtoh, Notes Sans, Painting With Chocolate, School Teacher and IBM Plex Serif were **not** bundled (no redistribution grant or no licence file). Older e2e tests were updated only where the toolbar moved (Tick/Cross now sit under More tools; the font list now has 23 options; Photo tools moved to the menu). Verified by Claude at `33f053b`: ESLint 0 problems; unit 98/98; build ok; `npm audit --omit=dev` 0 vulnerabilities; `scan:secrets` pass; `scan:secrets:history` 64 commits, 0 findings; Playwright **67/67** (sandbox Chromium via an external config). Not run: GitHub Actions on this commit, manual testing on a real Windows PC. Not done: no push, merge, PR, release, deployment, `main` change or rule change. Item (2) from the 2026-12-06 review is still open: `AI_RULES.md` §3 names `feature/deployment-readiness`; the active branch is `work`. Next AI: take the lock before editing.

- **2026-12-08 · Claude — follow-up on the owner's request ("make it 9.5/10"); lock taken and released in this entry (Status: FREE).** Owner-authorized continuation of the 2026-12-06 transfer. Local commits, **not pushed**: test commit (failing first) and implementation. Added: **Bold** and **Italic** text style (standard PDF fonts embed the real Helvetica/Times/Courier bold and italic faces; bundled fonts are drawn with synthetic style, exported as an image) and a **live font sample** under the font list. Verified by Claude: ESLint 0 problems; unit **100/100**; build ok; `npm audit --omit=dev` 0 vulnerabilities; `scan:secrets` pass; Playwright **69/69**. Not done and still blocking a 9.5/10 score: multi-select, page tools (delete, rotate, reorder), real-device and screen-reader testing, GitHub Actions run, manual Windows test. No push, deploy, `main` or rule changes.

