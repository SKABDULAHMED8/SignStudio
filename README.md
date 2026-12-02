# SignStudio

SignStudio is a browser-based utility with three tools. Live site (after release approval): https://skabdulahmed8.github.io/SignStudio/

1. **Signature Maker**: isolate handwriting or ink from plain paper in browser memory and export a transparent PNG. Automatic ink detection preserves black and coloured ink. It is not a general-purpose photo cutout tool.
2. **Image to PNG** (`photo-tools.html`): remove flat backgrounds connected to the image edge, then refine with manual erase, restore-original or draw brushes. Undo, redo and transparent PNG export are included. Complex backgrounds may need manual correction.
3. **PDF Editor** (`pdf-editor.html`): open PDFs up to 99 MB, fill supported interactive fields and add text, dates, ticks, crosses, photos or handwritten signatures. Drawn signatures can be positioned and resized. SignStudio does not apply cryptographic digital certificates or verify signer identity.

**Development branch:** `work`  
**Production status:** Not approved for release. The live `main` branch remains unchanged until explicit `Approve-Release` approval.

## Privacy and data lifecycle

- Selected files are processed locally in the browser.
- SignStudio does not upload documents, images or generated results to a SignStudio server.
- The application does not create accounts, profiles, a document library, saved files, saved images, passwords, backups, archives or document history.
- The application does not use IndexedDB, localStorage, sessionStorage, cookies or a service worker.
- The application does not register background sync or cache user files.
- Active files and intermediate results exist in browser memory only while the workspace is open.
- Use **Clear workspace** or close the tab when finished. The PDF editor warns before in-app close, reload and browser Back; the browser provides its native warning for tab close and toolbar reload. Clearing releases app-owned references and resources where possible. Browser memory reclamation remains browser-controlled. This is not secure physical memory erasure.
- Browser downloads, browser-managed HTTP cache and operating-system files remain under browser/OS control. The website cannot clear download history or guarantee deletion of downloaded files.

This app does not promise offline reopening. It must download its static app files from the website.

## Requirements

- Node.js 22 or newer
- npm
- Git

No API keys, backend, account, database or environment variables are required.

## Local development

```powershell
# Change to the folder where you extracted the work-branch ZIP.
Set-Location "<extracted SignStudio-work folder>"
npm ci
npm run dev
```

Open http://127.0.0.1:5173/SignStudio/ and keep the terminal open.

## Verification

```powershell
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run scan:secrets
npm run scan:secrets:history
npm audit
```

## Project structure

- `src/main.js`: app navigation and active workspace lifecycle
- `src/signature/processing/`: image cleanup pipeline
- `src/signature/signature-pad.js`: temporary handwritten signature capture and transparent PNG export
- `src/platform/worker-client.js`: temporary worker-based image processing
- `src/platform/file-io.js`: image decode and PNG export
- `src/pdf/editor.js`: PDF editor page (rendering, tools, photo handoff, unsaved-work warning and export)
- `src/photo/`: local Image to PNG segmentation, brush editing and export
- `src/pdf/errors.js`: plain-language PDF errors and the 99 MB limit
- `src/pdf/forms.js`: AcroForm field discovery and value application
- `src/pdf/pdf-export.js`: PDF output generation
- `styles/`: `app.css` (Home and Signature Maker), `photo-tools.css` (Image to PNG), `pdf-editor.css` (editor), shared `tokens.css`
- `docs/`: `HANDOFF.md` (engineering log); `docs/archive/` holds old debug notes
- `tests/unit/`: image, PDF and privacy boundary tests
- `tests/e2e/`: browser acceptance tests

## Known limits

- Password-protected PDFs are not supported yet; the editor says so instead of failing silently.
- Text with characters outside the standard PDF font (for example Hindi, Arabic or Chinese) is added to the PDF as a PNG image. It is **not selectable or searchable** in the exported PDF.
- The editor adds new content on top of pages; it does not edit existing PDF text.

## Release guard

Do not merge this branch into `main` or deploy it until the project owner gives the exact approval: `Approve-Release`.


## Search and sharing metadata

The site includes a canonical URL, Open Graph and Twitter card metadata, SoftwareApplication structured data, local favicon/app icons, a web app manifest, `robots.txt`, `sitemap.xml` and `llms.txt`. These improve crawler and link-preview understanding but do not guarantee indexing, rankings or AI citations.
