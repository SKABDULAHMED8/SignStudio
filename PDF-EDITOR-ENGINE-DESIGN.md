# PDF editor engine: implementation notes

## Design decisions
- Editable objects use PDF page coordinates, not CSS pixels. Zoom and responsive layout do not alter document dimensions.
- One shared object model covers text, marks, photos and handwritten signatures.
- Anchors store a normalized reference point on the object and its absolute page coordinate. Resizing preserves that page coordinate. Dragging and nudging move the object and its anchor together.
- Position lock is separate from anchoring. It prevents accidental movement without flattening or deleting the object.
- History stores serializable object snapshots. Binary image assets remain in a separate in-memory map keyed by object ID.
- PDF points are the canonical measurement unit. The UI can convert millimetres, inches and CSS pixels.
- PDF.js viewport conversion functions define the coordinate boundary between the visible page and PDF user space.

## Reference project review
The supplied ZIP contains app.js, detect.js and sample.pdf, but no LICENSE file or license declaration. SignStudio uses no reference source code or snippets. The design uses only general concepts: PDF.js rendering, pdf-lib write-back, line and box grouping, tap-to-type, grouped date entry, signature cleanup, and raster fallback for difficult inputs.

## Planned phases
1. Serializable editor model, anchor geometry, undo/redo and coordinate conversion.
2. Responsive document workspace, page navigation, zoom, selection, resize and properties.
3. Photo/signature placement, PDF write-back and object-level export verification.
4. Deterministic vector detection, raster fallback and manual correction.
5. Worker isolation, compression, mobile/accessibility QA and failure handling.

## Privacy
No personal details, signatures or document data are persisted. Editable state and binary assets remain in memory and are released when the document is closed.
