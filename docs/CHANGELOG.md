# SignStudio change log

This file records user-visible changes and the reason for each one. Engineering session state and test evidence live in [HANDOFF.md](HANDOFF.md).

## 2026-12-04 — Tool controls and workspace corrections

- Added real crop, clockwise / counter-clockwise rotation, horizontal / vertical flip, preview background, brush opacity and colour presets to Image to PNG. **Why:** the earlier editor exposed only a small set of brush controls and did not provide the image adjustments required for routine cutout correction.
- Added a shared pixel transform pipeline and byte-bounded undo history. **Why:** transforms must affect the exported pixels and the original restore source consistently; a fixed number of full-size snapshots can retain too much image memory.
- Added colour presets and custom ink synchronisation to PDF object properties and the handwritten signature pad. **Why:** users should not need to reopen a colour picker for common colours, and displayed presets must match the selected value.
- Embedded Image to PNG in the PDF Editor workspace and returned its PNG to the active PDF document. **Why:** the popup flow interrupted the document workflow and depended on browser popup permissions.
- Refined Home page labels and hierarchy, added a direct Image to PNG navigation link, removed repeated privacy panels and removed unconfirmed author / publisher placeholders from structured data. **Why:** reduce visual noise and avoid publishing placeholder metadata.
- Added a product-specific UI ruleset based on Unslop and relevant Taste / Arena principles. **Why:** the project needs a durable review standard so future changes preserve task clarity, accessibility, privacy and product identity.
- Automatic background removal remains edge-connected colour detection. It does not detect people, faces, clothing or semantic objects. **Why:** the existing algorithm does not contain a local computer-vision segmentation model; do not imply capabilities it does not have.
