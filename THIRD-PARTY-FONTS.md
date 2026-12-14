# Third-party fonts

SignStudio bundles the fonts below as local WOFF2 files in `public/fonts/`. They are loaded only when you pick them; nothing is fetched from a font CDN. Each licence text is in `public/fonts/licenses/`.

| Family | Category | Licence | Licence file |
|---|---|---|---|
| Patrick Hand | handwritten | OFL-1.1 | `public/fonts/licenses/patrick-hand-OFL.txt` |
| Shadows Into Light | handwritten | OFL-1.1 | `public/fonts/licenses/shadows-into-light-OFL.txt` |
| Merienda | handwritten | OFL-1.1 | `public/fonts/licenses/merienda-OFL.txt` |
| Satisfy | handwritten | Apache-2.0 | `public/fonts/licenses/LICENSE-Apache-2.0.txt` |
| Tillana | handwritten | OFL-1.1 | `public/fonts/licenses/tillana-OFL.txt` |
| Nothing You Could Do | handwritten | OFL-1.1 | `public/fonts/licenses/nothing-you-could-do-OFL.txt` |
| Gloock | display | OFL-1.1 | `public/fonts/licenses/gloock-OFL.txt` |
| Erica One | display | OFL-1.1 | `public/fonts/licenses/erica-one-OFL.txt` |
| Italiana | display | OFL-1.1 | `public/fonts/licenses/italiana-OFL.txt` |
| Poiret One | display | OFL-1.1 | `public/fonts/licenses/poiret-one-OFL.txt` |
| Lora | serif | OFL-1.1 | `public/fonts/licenses/lora-OFL.txt` |
| Crimson Pro | serif | OFL-1.1 | `public/fonts/licenses/crimson-pro-OFL.txt` |
| Libre Baskerville | serif | OFL-1.1 | `public/fonts/licenses/libre-baskerville-OFL.txt` |
| Young Serif | serif | OFL-1.1 | `public/fonts/licenses/young-serif-OFL.txt` |
| Instrument Sans | sans | OFL-1.1 | `public/fonts/licenses/instrument-sans-OFL.txt` |
| Work Sans | sans | OFL-1.1 | `public/fonts/licenses/work-sans-OFL.txt` |
| Outfit | sans | OFL-1.1 | `public/fonts/licenses/outfit-OFL.txt` |
| Bricolage Grotesque | sans | OFL-1.1 | `public/fonts/licenses/bricolage-grotesque-OFL.txt` |
| JetBrains Mono | mono | OFL-1.1 | `public/fonts/licenses/jetbrains-mono-OFL.txt` |
| DM Mono | mono | OFL-1.1 | `public/fonts/licenses/dm-mono-OFL.txt` |

## Supplied but not bundled

These fonts were in the supplied archive but are **not** included, because their terms do not grant redistribution inside an app:

- **Agamtoh** and **Notes Sans**: 1001Fonts Free For Commercial Use licence (use is allowed, redistribution of the font files is not).
- **Painting With Chocolate**: marked "Freeware" with no redistribution grant.
- **School Teacher**, **IBM Plex Serif**: no licence file in the archive.

Other archive fonts (Arsenal SC, Big Shoulders, Boldonse, Geist Mono, Jura and the rest) are OFL but were left out to keep the app small; add a row to `src/pdf/fonts.js` and a WOFF2 file to include one.
