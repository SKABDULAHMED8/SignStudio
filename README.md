# SignStudio

**Browser-based signature preparation, image cleanup, and PDF editing.** SignStudio runs in your browser and processes selected files locally on your device.

[Open SignStudio](https://skabdulahmed8.github.io/SignStudio/) · [Report a bug](https://github.com/SKABDULAHMED8/SignStudio/issues) · [Source code](https://github.com/SKABDULAHMED8/SignStudio)

## Features

### Signature Maker
- Extract handwriting or ink from a plain-paper image.
- Adjust the cleanup result and preview it on transparent, white, or dark backgrounds.
- Export a transparent PNG.

### Image to PNG
- Remove flat-colour backgrounds connected to the image edge.
- Refine the result with erase, restore, and draw brushes.
- Crop, rotate, flip, undo, and redo edits.
- Export a transparent PNG or send the result to the PDF Editor.

### PDF Editor
- Open PDF documents up to 99 MB.
- Fill supported interactive PDF form fields.
- Add text, dates, ticks, crosses, bullet points, photos, and handwritten signatures.
- Move, resize, and rotate added objects; choose ink colours and supported fonts.
- Export the edited PDF.

## Privacy model

- PDF and image processing takes place locally in the browser.
- SignStudio does not upload selected documents or images to a SignStudio server.
- The application does not create accounts or save documents, images, signatures, or editing history.
- The application does not use localStorage, sessionStorage, IndexedDB, cookies, or a service worker for user data.
- Active work remains in browser memory while the workspace is open. Downloaded files remain under browser and operating-system control.

Close the workspace when you finish. Clearing the workspace releases application-owned references where possible. It is not a guarantee of secure physical memory erasure.

## Run locally

### Requirements

- Node.js 22 or newer
- npm
- Git (optional, for cloning the repository)

### Install and start

```bash
git clone https://github.com/SKABDULAHMED8/SignStudio.git
cd SignStudio
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/SignStudio/**. Keep the terminal open while you use the app. Stop the development server with `Ctrl+C`.

### Quality checks

```bash
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Run `npm run build` before the Playwright suite. The browser tests use the production build. The repository CI workflow also runs secret scans and a production dependency audit.

For the Windows walkthrough and manual test checklist, see [RUN-AND-TEST-PC.md](RUN-AND-TEST-PC.md).

## Production deployment

The production site is hosted with GitHub Pages at:

**https://skabdulahmed8.github.io/SignStudio/**

Deployment is controlled by [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). It is a manual GitHub Actions workflow. It installs the locked dependencies, runs the unit tests, builds the site, runs Playwright tests, and deploys the generated `dist/` directory. The workflow requires the explicit `Approve-Release` input.

To deploy from GitHub:

1. Open the repository's **Actions** tab.
2. Select **Deploy SignStudio to GitHub Pages**.
3. Select **Run workflow** on `main`.
4. Select `Approve-Release` and start the workflow.
5. Confirm that both the build-and-test and deploy jobs succeed.

The workflow must finish successfully before the site is considered deployed. GitHub Pages must use **GitHub Actions** as its build and deployment source.

## Project layout

- `index.html` — Home and Signature Maker entry point
- `about.html` — Maintainer, privacy, supported features and product limits
- `pdf-editor.html` — PDF Editor
- `photo-tools.html` — Image to PNG
- `src/` — application modules and processing logic
- `styles/` — application styles
- `public/` — icons, fonts, search metadata, and static assets
- `docs/SEO-AEO-GEO.md` — search visibility implementation notes and hosting limitations
- `tests/unit/` — unit tests
- `tests/e2e/` — browser acceptance tests
- `docs/` — engineering notes, changelog, and UX rules
- `.github/workflows/` — CI, diagnostics, and Pages deployment workflows

## Known limitations

- Password-protected PDFs are not supported.
- The PDF Editor adds content over existing pages; it does not rewrite existing PDF text.
- Text that cannot be represented by the standard PDF fonts, including some non-Latin characters, is rasterized as an image. Such text is not selectable or searchable in the exported PDF.
- Bundled-font text is exported as an image to preserve its appearance. It is not selectable or searchable.
- Image background removal uses edge-connected flat-colour segmentation. It is not AI object, person, or face segmentation. Complex backgrounds may need manual brush correction.
- Photo editing is limited to 8 megapixels and 24 MB per input image. Undo history is limited to 64 MiB.
- SignStudio does not apply cryptographic digital signatures or verify signer identity.

## Fonts and third-party licences

Bundled fonts and their redistribution licences are documented in [THIRD-PARTY-FONTS.md](THIRD-PARTY-FONTS.md) and `public/fonts/licenses/`.

## Licence

See [LICENSE](LICENSE).
