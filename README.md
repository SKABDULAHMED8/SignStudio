# SignStudio

**A browser-based workspace for signatures, image cleanup, and PDF editing.**

SignStudio helps you prepare handwritten signatures, create transparent PNG images, and add content to PDF documents. It runs locally in your browser. Your documents and images are processed on your device.

[Open the repository](https://github.com/SKABDULAHMED8/SignStudio) · [Report an issue](https://github.com/SKABDULAHMED8/SignStudio/issues)

---

## Features

### Signature Maker
- Import a photo or scan of a handwritten signature.
- Adjust image processing controls and preview the result.
- Preview the signature on transparent, white, or dark backgrounds.
- Export a transparent PNG.

### Image to PNG
- Import JPG, PNG, or WebP images.
- Remove a flat-colour background with adjustable tolerance.
- Refine the result with erase and restore brushes.
- Undo and redo edits.
- Crop, rotate, and flip the image.
- Export a transparent PNG.

> Background removal uses flat-colour flood fill. It is not AI object segmentation. Complex backgrounds may require manual brush refinement.

### PDF Editor
- Open PDF documents and fill supported form fields.
- Add text, handwritten signatures, and photos.
- Select, move, rotate, resize, and delete added objects.
- Export the edited document as a PDF.

### Privacy-first processing
- No account or API key is required.
- No application server is required to process documents.
- Files are processed in the browser and are not intentionally uploaded.
- The application does not use browser storage for document persistence.

---

## Run locally

### Requirements

- Node.js 22 LTS recommended. Node.js 20.19 or newer is also supported by the pinned Vite 7 toolchain.
- npm (included with Node.js).
- A current version of Chrome or Microsoft Edge.

### 1. Get the source

Download the repository ZIP from GitHub and extract it. Or clone the repository:

```powershell
git clone https://github.com/SKABDULAHMED8/SignStudio.git
cd SignStudio
```

### 2. Install dependencies

```powershell
npm ci
```

### 3. Start the development server

```powershell
npm run dev
```

Open:

**http://127.0.0.1:5173/SignStudio/**

Keep the terminal open while using the application. Press `Ctrl+C` to stop the server.

---

## Quality checks

Run these commands from the project root:

```powershell
npm run lint
npm test
npm run build
```

For browser tests, install Playwright Chromium once:

```powershell
npx playwright install chromium
npm run test:e2e
```

Build before running the end-to-end suite. The browser tests use the production build.

To preview the production build locally:

```powershell
npm run preview
```

Then open **http://127.0.0.1:4173/SignStudio/**.

Optional secret scans require a Git clone and Python:

```powershell
pip install detect-secrets==1.5.0
npm run scan:secrets
npm run scan:secrets:history
```

---

## File and processing limits

| Tool | Current documented limit |
|---|---:|
| Signature Maker | 24 MB per image |
| Image to PNG | 24 MB and 8 megapixels |
| PDF Editor | 99 MiB per PDF |

Large images and PDFs can use substantial browser memory. Close unused tabs and avoid importing several large files at once.

## Known limitations

- Background removal is based on flat-colour flood fill, not AI object recognition.
- PDF text uses the standard Helvetica, Times Roman, and Courier fonts.
- Some characters that standard PDF fonts cannot encode (for example, ₹ and Indic scripts) are exported as image content and are not selectable as text.
- Exported PDFs should be checked in a separate PDF viewer before sharing or printing.

## Troubleshooting

| Problem | What to do |
|---|---|
| `node` or `npm` is not recognised | Install Node.js, close PowerShell, and open a new terminal. |
| PowerShell blocks npm scripts | Use Command Prompt, or set the current-user execution policy to `RemoteSigned`. |
| The app shows a blank page or 404 | Use the full URL, including `/SignStudio/`. |
| Port 5173 is already in use | Stop the other development server before starting SignStudio. |
| Playwright cannot find Chromium | Run `npx playwright install chromium`. |
| Browser tests fail after source changes | Run `npm run build` before `npm run test:e2e`. |
| Secret scan reports that this is not a Git repository | Run the scan from a Git clone, not from a downloaded source ZIP. |

## Project structure

The application source is organized by feature:

- `src/pdf/` — PDF editing and export logic.
- `src/photo/` — image processing tools.
- `styles/` — application and tool styles.
- `public/` — static assets.
- `tests/unit/` — unit tests.
- `tests/e2e/` — browser end-to-end tests.
- `docs/` — engineering and usage documentation.

## Development principles

- Keep document processing local to the browser.
- Do not add remote uploads, analytics, or persistent document storage without an explicit product decision.
- Preserve accessible keyboard navigation and responsive layouts.
- Add regression tests for bug fixes and user-facing behavior changes.
- Keep third-party font and asset licence notices with the distributed assets.

## License

See [LICENSE](LICENSE) for the project's license. Third-party assets may have separate licence terms; retain their notices when redistributing them.
