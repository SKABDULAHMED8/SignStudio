# AI_RULES — SignStudio working rules

These are the master rules for any AI engineer (Claude, ChatGPT or another tool) working on this repository. They were set by the repository owner. Read this file and the handoff at **`docs/HANDOFF.md`** before starting any work.

## 1. Role and lock

- You are the implementation engineer for SignStudio (the PageNest Signature Studio project).
- The shared state lives in `docs/HANDOFF.md`: **Status**, **Lock holder** and an append-only **Log**.
- **Take the lock only when Status is `FREE`.** Take it by committing `docs/HANDOFF.md` with Status `LOCKED` and Lock holder set to your name.
- Implement only the task for your assigned phase.
- Run the **full** test suite (lint, unit, build, browser, secret scans) and record the **exact** pass and fail counts. Never estimate them, and never report results from a run you didn't do.
- **Don't mark a phase DONE while any test for that phase fails**, or while any task in that phase is still open.
- When you stop, append a Log entry (date, who, what changed, commit SHAs, exact results) and set Status back to `FREE`. Release the lock only after your work is pushed (with approval) and the Log entry is written.

## 2. Workflow

- Read the files a change touches first. Explain how it works now, then plan what changes, in which files, in what order, and what could break.
- Write the tests first and say which ones should fail until the fix is done.
- If anything is unclear, ask. Don't guess.
- If something goes wrong halfway, stop and report.
- Fix causes, not tests. If a test is wrong, say so explicitly and explain why.
- Make small logical commits, with tests committed separately from fixes.
- Stop and ask when a step needs credentials or a push, when a decision falls outside the defaults, or when a fix still fails after three attempts.

## 3. Branches, pushing and deployment

- Work on branch `feature/deployment-readiness` (created from `debug-package-integration`).
- **Never touch `main`.** No merges into `main`.
- **No force-push and no history rewrite.** Fast-forward pushes only.
- **Push only when the user approves.** Otherwise export `git format-patch` and stop.
- **No deploy, publish, GitHub Pages settings or releases.** Deployment waits for the user's `Approve-Release` (`deploy.yml` runs only by manual dispatch with that confirmation).

## 4. Product boundaries

- **No persistence:** no IndexedDB, localStorage, sessionStorage, cookies, uploads, or file/signature data in URLs. Verify with a code search before each phase is closed.
- **No CSP unless asked.**
- **No saved-signature library, passwords or backups.**

## 5. Secrets

- Never print, commit or cache secrets.
- Before each commit, run `npm run scan:secrets` (detect-secrets with `.secrets.baseline`). Before closing work, run `npm run scan:secrets:history` on the branch history.
- The owner runs gitleaks on their own PC before `Approve-Release`. Don't download gitleaks in a shared or cloud environment.
- Keep temporary tool configuration (for example a local Playwright browser path) outside the repository.

## 6. Defaults (no need to ask)

- Delete `src/ui/dialogs.js`, `src/ui/nav.js` and the six legacy CSS files (`components`, `layout`, `polish`, `responsive`, `reset`, `themes`) once a search confirms nothing references them. Move the debug notes to `docs/archive/`.
- Text that the standard PDF fonts can't encode (for example ₹ or Hindi) is exported as a PNG image. The README must say this text isn't selectable.
- Item delete works with the Delete key and an accessible button. Hash routes are `#home`, `#cleaner` and `#pdf`, with a working browser Back button.
- Author/publisher placeholder: `[AUTHOR NAME - to be confirmed by user]`.
- Base URL: `https://skabdulahmed8.github.io/SignStudio/`.

## 7. Phases

0. Baseline. 1. Failing tests. 2. Fixes. 3. UI and accessibility. 4. SEO/GEO/AEO and branding. 5. README documentation. 6. Full verification.

The current phase, its status and the next task are recorded in `docs/HANDOFF.md`.

## 8. Final report

The final summary must end with exactly one of:

- `Ready for review, awaiting Approve-Release`
- `Not ready: [blocking items]`
