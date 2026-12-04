# SignStudio UX and engineering rules

**Purpose:** keep SignStudio a precise document utility, not a generic AI landing page or a decorative mock-up. A tool is complete only when its controls change the file, its states are clear, and its result can be reviewed and exported.

## 1. Product direction

SignStudio serves people cleaning handwritten signatures and images, then placing those assets or other content into PDFs. The UI should feel like a document workspace: calm surfaces, clear controls, visible selection, predictable undo, and no surprise data handling.

Use the existing SignStudio navy / blue brand identity. Do not introduce a second accent system, gradient text, glow effects, decorative blobs, glass effects, or visual features that do not help a document task. Prefer sentence case. Use descriptive labels, not promotional copy or fake metrics. Avoid emoji as product icons; use the existing mark or consistent inline SVG line icons.

Keep page structure and user-facing workflows unless a change solves a verified usability issue. Do not replace working product UI with an unrelated dashboard template.

## 2. Unslop reference and attribution

The visual cleanup principles in this document adapt the audit-and-refine workflow from [Unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (@heydamir), licensed CC BY 4.0.

> Part of unslop by Damir Sokolovsky (@heydamir), CC BY 4.0. Keep this credit in copies and adaptations.

Use Unslop as a quality check, not as a requirement to restyle every page identically. Remove unnecessary visual noise; retain the product identity and real functionality.

## 3. Taste and Arena principles

- The installed Taste frontend skill is used for the Home / marketing surface: hierarchy, rhythm, restrained colour, useful copy and clear tool entry points. It is not a substitute for a product-editor interaction system.
- Apply the relevant [Arena design-system principles](https://github.com/dravensoft-dev/arena) to the application surfaces: semantic design tokens, consistent component states, accessible controls and explicit keyboard behaviour. The repository is vanilla JavaScript and CSS, so do not add Arena's React or Angular packages solely for styling.
- Use a measurable design review: task completion, control discoverability, visible state, keyboard/focus behaviour, responsive layout and consistency. A visually attractive screenshot does not prove a working flow.

## 4. Layout, colour, type and motion

- Use the existing token layer and a 4-pixel spacing rhythm. Prefer named reusable tokens over new isolated values.
- Use neutral surfaces and one primary action colour per view. Keep text readable against its surface; never use low-contrast muted text for important instructions or state.
- Use a small type scale. Keep labels in sentence case. Use weight and spacing to establish hierarchy instead of oversized bold text and excessive letter spacing.
- Keep controls grouped by task: source, edit, transform, preview and export. Avoid repeated settings panels and controls with ambiguous names.
- Target at least 40–44 CSS pixels for frequently used touch controls where the layout permits. Compact desktop controls must still have a visible focus outline and an adequate hit area.
- Use short, purposeful transitions only. Respect `prefers-reduced-motion`. No pulsing, looping or decorative motion.

## 5. Functional contract for every tool

A visible control must perform its labelled action. For every setting:

1. Give it a persistent text label and the correct unit.
2. Show the current value next to range controls.
3. Apply the value to the output, not only to its label.
4. Keep related controls synchronised when the same setting appears in more than one panel.
5. Show a clear disabled state when a required image or PDF is absent.
6. Announce operation status and failures in a status region.
7. Preserve an undo path for edits where an undoable state is available.
8. Keep export actions disabled until a valid output exists.

Image to PNG groups its controls as background removal, brush settings, colour palette, transform, preview and export. Crop must be selected and applied deliberately. Rotation and flips must modify pixel data, not only CSS appearance. Erase, restore and draw must honour brush size and opacity. Restore must use the source image in the same transformed coordinate space.

PDF Editor presets and custom colour inputs must update the selected object. The signature pad must apply the selected ink colour to subsequent strokes. The Image to PNG editor must return edited PNG data into the open PDF workspace without opening a separate browser tab.

## 6. Image-processing truth and limits

The current automatic background remover is a local edge-connected colour flood fill with tolerance and feather controls. It is useful for uniform or nearly uniform backgrounds. It does **not** identify people, faces, clothes, hair, or semantic objects. Do not label it AI, face detection, clothing detection or person segmentation.

No LLM is required for the current image and PDF editing functions. If semantic segmentation is added later, it must use a browser-compatible computer-vision model with a checked redistribution licence, documented model size, pinned version, local weights, no image upload, tested model loading failure behaviour and measured memory/performance on supported devices. Never add an external inference service as a silent fallback.

Image to PNG accepts images up to 24 MB and 8 megapixels. Its undo snapshots have a 64 MiB budget; the available history depth depends on image size. Do not increase the pixel or history budget without checking peak memory use.

## 7. Privacy and lifecycle

- Keep image, signature and PDF data in browser memory only.
- Do not add IndexedDB, localStorage, sessionStorage, cookies, persistent document history, saved signatures, background sync, service workers, file uploads, analytics or third-party image processing.
- Revoke object URLs and release canvas / worker references when the tool clears or closes.
- Do not put file bytes, signature pixels or private filenames into URLs, logs or telemetry.
- Explain browser-managed downloads and caches accurately; the app cannot erase those.

## 8. Reusable code and test requirements

- Keep pure pixel operations in `src/photo/processing/`; keep DOM, pointer events and canvas lifecycle in `src/photo/photo-tools.js`.
- Reuse the same transform pipeline for the visible image and the restore source, so erase/restore stays aligned after crop, rotate and flip.
- Keep undo/redo in a small byte-bounded history module. Do not retain an arbitrary fixed number of full-size images.
- Keep PDF geometry in the existing PDF coordinate modules. Do not introduce a second position-conversion path.
- Add a unit test before changing an algorithm. Test pixel coordinates, edge cases, limits and invalid inputs. Add Playwright coverage for the actual user interaction and export/handoff path.
- Run lint, unit tests, production build, browser tests, secret scans and production dependency audit. Report exactly which checks passed and which could not run.
- Keep documentation factual. Update `README.md` for product behaviour, `CHANGELOG.md` for changes and rationale, and append to `HANDOFF.md` for session state, test evidence, risks and next steps.

## 9. Release boundaries

Work on the `work` branch. Do not change `main`, merge, create a release or deploy without the owner's explicit `Approve-Release` approval.
