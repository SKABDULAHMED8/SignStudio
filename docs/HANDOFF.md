# SignStudio — Engineering Handoff

| Field | Value |
|---|---|
| **Status** | ACTIVE — Claude is running (joint sequential mode) |
| **Lock holder** | Claude (owner-authorized transfer from ChatGPT, 2026-11-29 12:14 IST; task: Phase 2 PDF errors, then Phases 3–6) |
| Repository | `SKABDULAHMED8/SignStudio` |
| Branch | `feature/deployment-readiness` |
| Verified code HEAD | `fce5196b707f32fa163b4accc4f5e02f0152ba32` (later commits change only `AI_RULES.md` and this file) |
| Current phase | Phase 2 — IN PROGRESS (Home integration complete; readable PDF errors still open) |
| `main` | untouched (`22064ea5365b199077a1c8e74c20a3dbb585937b`) |
| Deployment | none (`deploy.yml` is manual `workflow_dispatch` + `Approve-Release` only) |

**Rules:** read [`AI_RULES.md`](../AI_RULES.md) (repository root) first. It defines the lock protocol and all working rules, and points back to this file, `docs/HANDOFF.md`.

**About this file's own commit:** this file is committed on top of the code baseline, so it can't contain its own SHA. Check with `git log -1 -- docs/HANDOFF.md`: its parent must be the prior handoff commit, and it must change only this file.

## Log (append-only, newest last)

- **2026-11-29 · Claude** — Handoff created at code HEAD `2d92a92` (commit `953c6dc`, pushed with user approval). Unit 50/2, browser 15/12, lint 0, build ok.
- **2026-11-29 · ChatGPT** (reported by the user, not committed by ChatGPT) — Verified remote HEAD `953c6dc` with parent `2d92a92`; reviewed source only; ran no tests; no file changes. Noted that Phase 2 was not on the remote and that lock fields were missing.
- **2026-11-29 07:45 IST · Claude** — Took the lock (Status was FREE according to the user's snapshot; the repo had no lock field yet). Committed Phase 2 Home integration as `97b613e` (tests) and `fce5196` (fixes). Full suite on `fce5196` after `npm ci` and a clean build: lint 0 problems; unit **53 total, 51 pass, 2 fail**; browser **27 total, 22 pass, 5 fail**; build ok; secret scans clean; `npm audit` 0. All Phase 2 tests pass. Phase 2 is not DONE because readable PDF error messages are still open. Released the lock: Status FREE.
- **2026-11-29 07:50 IST · Claude** — Took the lock to push (user approved the push). Added `AI_RULES.md` (`91c7fc9`) with the owner's master rules, pointing to `docs/HANDOFF.md`. Pushed `97b613e`, `fce5196`, `41160c7` and `91c7fc9` fast-forward from `953c6dc` (no force, no rewrite). `git ls-remote` confirms `feature/deployment-readiness` = `91c7fc9fad5fe8fc0455dc31e9807d6da5608ce0`, matching the last pushed commit; `main` unchanged. **GitHub Actions for `91c7fc9`: has not run — 0 workflow runs, 0 check runs** (no workflow triggers on pushes to this branch). Test results are the local run recorded above for `fce5196` (unit 51/2, browser 22/5); the pushed commits after it change only documentation. The lock was not visible on GitHub during the push, because `41160c7` already recorded FREE and history isn't rewritten. Released the lock after this entry: Status FREE. Phase 2 remains IN PROGRESS.
- **2026-11-29 07:50 IST · Claude** — Pushed `d4f9430` (handoff only, under the user's standing approval); GitHub showed `d4f9430a318e8db087b0b143a49d28451ecafbab`.
- **2026-11-29 07:52 IST · Claude** — Status was FREE on GitHub. Took the lock for the Phase 2 task "readable PDF error messages" (see §3 item 1).
- **2026-11-29 08:04 IST · ChatGPT** — The owner explicitly authorized ChatGPT and Claude to share SignStudio development tasks through this handoff. Claude's lock was transferred to ChatGPT because Claude's session was unavailable; no concurrent edit is authorized. ChatGPT now owns only Phase 2 readable PDF errors. Deployment, PR creation/merge to `main`, and other high-risk actions remain gated by the owner's approval.
- **2026-11-29 12:14 IST · Claude — owner-authorized transfer.** The owner transferred the lock from ChatGPT to Claude, effective immediately. Prior holder: ChatGPT. New holder: Claude. Reason: the owner assigned Claude to finish the Phase 2 PDF error-handling gaps and continue the deployment-readiness work (Phases 3–6). The owner also set **joint sequential mode**: there is no lock contest between the two AIs. One AI runs at a time and the other waits until that run finishes. If Claude hits its usage limit mid-run, ChatGPT continues from the last pushed state; when Claude resumes, it first checks this handoff and the branch, then continues from there. Evidence accepted for `c780101` (Claude's local run, no CI): lint 0; unit 53 total, 51 pass, 2 fail; browser 30 total, 25 pass, 5 fail; PDF editor spec 5/5; secret scans clean (113 files; 56 commits); `npm audit` 0. GitHub Actions has not run for `c780101`. Phase 2 remains IN PROGRESS.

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
None at `fce5196` (`git status` clean). The only later change is this file.
