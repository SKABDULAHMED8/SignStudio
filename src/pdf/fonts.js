// Fonts the PDF editor offers. Standard fonts are embedded text in the PDF; bundled fonts are
// drawn like the preview and exported as an image, so that text is not selectable in the PDF.
// Every bundled font is OFL-1.1 or Apache-2.0 and ships with its licence (see THIRD-PARTY-FONTS.md).
export const STANDARD_FONTS = Object.freeze(['Helvetica', 'Times Roman', 'Courier']);
export const FONT_CATEGORIES = Object.freeze([
  { id: 'standard', label: 'Standard PDF' },
  { id: 'handwritten', label: 'Handwritten' },
  { id: 'display', label: 'Display' },
  { id: 'serif', label: 'Serif' },
  { id: 'sans', label: 'Sans-serif' },
  { id: 'mono', label: 'Monospace' }
]);
export const FONT_CATALOG = Object.freeze([
  { family: 'Patrick Hand', category: 'handwritten', file: 'patrick-hand.woff2', license: 'OFL-1.1', licenseFile: 'patrick-hand-OFL.txt' },
  { family: 'Shadows Into Light', category: 'handwritten', file: 'shadows-into-light.woff2', license: 'OFL-1.1', licenseFile: 'shadows-into-light-OFL.txt' },
  { family: 'Merienda', category: 'handwritten', file: 'merienda.woff2', license: 'OFL-1.1', licenseFile: 'merienda-OFL.txt' },
  { family: 'Satisfy', category: 'handwritten', file: 'satisfy.woff2', license: 'Apache-2.0', licenseFile: 'LICENSE-Apache-2.0.txt' },
  { family: 'Tillana', category: 'handwritten', file: 'tillana.woff2', license: 'OFL-1.1', licenseFile: 'tillana-OFL.txt' },
  { family: 'Nothing You Could Do', category: 'handwritten', file: 'nothing-you-could-do.woff2', license: 'OFL-1.1', licenseFile: 'nothing-you-could-do-OFL.txt' },
  { family: 'Gloock', category: 'display', file: 'gloock.woff2', license: 'OFL-1.1', licenseFile: 'gloock-OFL.txt' },
  { family: 'Erica One', category: 'display', file: 'erica-one.woff2', license: 'OFL-1.1', licenseFile: 'erica-one-OFL.txt' },
  { family: 'Italiana', category: 'display', file: 'italiana.woff2', license: 'OFL-1.1', licenseFile: 'italiana-OFL.txt' },
  { family: 'Poiret One', category: 'display', file: 'poiret-one.woff2', license: 'OFL-1.1', licenseFile: 'poiret-one-OFL.txt' },
  { family: 'Lora', category: 'serif', file: 'lora.woff2', license: 'OFL-1.1', licenseFile: 'lora-OFL.txt' },
  { family: 'Crimson Pro', category: 'serif', file: 'crimson-pro.woff2', license: 'OFL-1.1', licenseFile: 'crimson-pro-OFL.txt' },
  { family: 'Libre Baskerville', category: 'serif', file: 'libre-baskerville.woff2', license: 'OFL-1.1', licenseFile: 'libre-baskerville-OFL.txt' },
  { family: 'Young Serif', category: 'serif', file: 'young-serif.woff2', license: 'OFL-1.1', licenseFile: 'young-serif-OFL.txt' },
  { family: 'Instrument Sans', category: 'sans', file: 'instrument-sans.woff2', license: 'OFL-1.1', licenseFile: 'instrument-sans-OFL.txt' },
  { family: 'Work Sans', category: 'sans', file: 'work-sans.woff2', license: 'OFL-1.1', licenseFile: 'work-sans-OFL.txt' },
  { family: 'Outfit', category: 'sans', file: 'outfit.woff2', license: 'OFL-1.1', licenseFile: 'outfit-OFL.txt' },
  { family: 'Bricolage Grotesque', category: 'sans', file: 'bricolage-grotesque.woff2', license: 'OFL-1.1', licenseFile: 'bricolage-grotesque-OFL.txt' },
  { family: 'JetBrains Mono', category: 'mono', file: 'jetbrains-mono.woff2', license: 'OFL-1.1', licenseFile: 'jetbrains-mono-OFL.txt' },
  { family: 'DM Mono', category: 'mono', file: 'dm-mono.woff2', license: 'OFL-1.1', licenseFile: 'dm-mono-OFL.txt' }
].map(font => Object.freeze(font)));
export const isCustomFont = family => FONT_CATALOG.some(font => font.family === family);
export const fontsByCategory = id => id === 'standard' ? [...STANDARD_FONTS].map(family => ({ family })) : FONT_CATALOG.filter(font => font.category === id);
export const allFontFamilies = () => [...STANDARD_FONTS, ...FONT_CATALOG.map(font => font.family)];
// CSS stack used by the canvas preview and the image export for a family.
export const customFontStack = family => `"${family}", cursive, sans-serif`;
