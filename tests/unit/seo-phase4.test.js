// Phase 4: SEO / GEO / AEO metadata and branding assets. Written before the fixes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat, access } from 'node:fs/promises';
import { PNG } from './png-reader.js';

const ROOT = new URL('../../', import.meta.url);
const text = path => readFile(new URL(path, ROOT), 'utf8');
const BASE = 'https://skabdulahmed8.github.io/SignStudio/';

function jsonLd(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .flatMap(match => { const data = JSON.parse(match[1]); return Array.isArray(data) ? data : data['@graph'] ?? [data]; });
}

test('phase 4: the app describes its PDF tool as the PDF Editor everywhere', async () => {
  for (const path of ['index.html', 'public/llms.txt', 'public/site.webmanifest']) {
    assert.doesNotMatch(await text(path), /PDF Filler/, `${path} still says "PDF Filler"`);
  }
});

test('phase 4: structured data contains no unconfirmed author or publisher placeholders', async () => {
  const app = jsonLd(await text('index.html')).find(item => item['@type'] === 'SoftwareApplication');
  assert.ok(app, 'SoftwareApplication exists');
  assert.equal(app.author, undefined);
  assert.equal(app.publisher, undefined);
  assert.doesNotMatch(await text('index.html'), /\[AUTHOR NAME|to be confirmed by user/i);
  assert.ok(app.featureList.some(feature => /PDF Editor|edit PDF/i.test(feature)));
});

test('phase 4: the PDF editor page has its own canonical URL, description, preview tags and icons', async () => {
  const html = await text('pdf-editor.html');
  assert.match(html, /<title>[^<]*PDF Editor[^<]*SignStudio[^<]*<\/title>/);
  assert.ok(html.includes(`rel="canonical" href="${BASE}pdf-editor.html"`));
  assert.match(html, /<meta name="description" content="[^"]{60,160}">/);
  assert.match(html, /<meta name="robots" content="index,follow/);
  for (const tag of ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card']) assert.match(html, new RegExp(`(property|name)="${tag}"`), tag);
  assert.ok(html.includes(`property="og:url" content="${BASE}pdf-editor.html"`));
  for (const href of ['/SignStudio/favicon.ico', '/SignStudio/favicon.svg', '/SignStudio/apple-touch-icon.png', '/SignStudio/site.webmanifest']) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
});

test('phase 4: the sitemap lists Home and both tool pages', async () => {
  const sitemap = await text('public/sitemap.xml');
  assert.ok(sitemap.includes(`<loc>${BASE}</loc>`));
  assert.ok(sitemap.includes(`<loc>${BASE}pdf-editor.html</loc>`));
  assert.ok(sitemap.includes(`<loc>${BASE}photo-tools.html</loc>`));
});

test('phase 4: the build stamps every sitemap lastmod with the build date', async () => {
  const { stampSitemap } = await import('../../scripts/sitemap-date.mjs');
  const xml = '<url><lastmod>2020-01-01</lastmod></url><url><lastmod>2021-02-03</lastmod></url>';
  assert.equal(stampSitemap(xml, new Date('2026-12-05T10:00:00Z')), '<url><lastmod>2026-12-05</lastmod></url><url><lastmod>2026-12-05</lastmod></url>');
  assert.match(await text('vite.config.js'), /stampSitemap/);
});

test('phase 4: llms.txt explains all three tools, their limits and the privacy model', async () => {
  const llms = await text('public/llms.txt');
  for (const pattern of [/PDF Editor/, new RegExp(`${BASE.replace(/[./]/g, '\\$&')}pdf-editor\\.html`), /99 MB/, /not selectable/i, /password-protected/i, /does not upload/i, /JPG, PNG (or|and) WEBP/i, /Image to PNG/i, /Signature Maker/i, /photo-tools\.html/, /## FAQ/]) {
    assert.match(llms, pattern);
  }
});

test('phase 4: the header shows the SignStudio mark and keeps "SignStudio" as the link name', async () => {
  for (const path of ['index.html', 'pdf-editor.html']) {
    const html = await text(path);
    assert.match(html, /<a class="(brand|editor-brand)"[^>]*>\s*<img [^>]*src="\/SignStudio\/favicon\.svg"[^>]*alt=""[^>]*>/, path);
  }
});

test('phase 4: favicon.ico contains 16, 32 and 48 px images', async () => {
  const ico = await readFile(new URL('public/favicon.ico', ROOT));
  assert.equal(ico.readUInt16LE(2), 1, 'ICO type');
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16] || 256).sort((a, b) => a - b);
  for (const size of [16, 32, 48]) assert.ok(sizes.includes(size), `${size}px entry (has ${sizes})`);
});

test('phase 4: the favicon SVG uses the new brand colours', async () => {
  const svg = await text('public/favicon.svg');
  assert.match(svg, /viewBox="0 0 64 64"/);
  assert.doesNotMatch(svg, /#172b4d/i, 'old navy icon colour');
});

test('phase 4: emblem icons are clean crops with no wordmark fragments along the bottom edge', async () => {
  for (const path of ['public/icon-192.png', 'public/icon-512.png']) {
    const png = PNG.read(await readFile(new URL(path, ROOT)));
    assert.equal(png.width, png.height, `${path} is square`);
    const bottomRows = Math.round(png.height * 0.06);
    assert.equal(png.alphaInRows(png.height - bottomRows, png.height), 0, `${path} bottom ${bottomRows} rows are transparent`);
  }
});

test('phase 4: the maskable and Apple icons are opaque full-bleed squares', async () => {
  for (const path of ['public/icon-maskable-512.png', 'public/apple-touch-icon.png']) {
    const png = PNG.read(await readFile(new URL(path, ROOT)));
    for (const [x, y] of [[0, 0], [png.width - 1, 0], [0, png.height - 1], [png.width - 1, png.height - 1]]) {
      assert.equal(png.pixel(x, y)[3], 255, `${path} corner ${x},${y} is opaque`);
    }
  }
});

test('phase 4: the share image is 1200 x 630 and the unused JPG copy is removed', async () => {
  const png = PNG.read(await readFile(new URL('public/social-preview.png', ROOT)));
  assert.deepEqual([png.width, png.height], [1200, 630]);
  await assert.rejects(access(new URL('public/social-preview.jpg', ROOT)), 'social-preview.jpg is not referenced and should be removed');
  assert.ok((await stat(new URL('public/social-preview.png', ROOT))).size < 400 * 1024, 'share image stays under 400 KB');
});

test('phase 4: Image to PNG has its own canonical URL and local app icons', async () => {
  const html = await text('photo-tools.html');
  assert.ok(html.includes(`rel="canonical" href="${BASE}photo-tools.html"`));
  for (const href of ['/SignStudio/favicon.ico', '/SignStudio/favicon.svg', '/SignStudio/apple-touch-icon.png', '/SignStudio/site.webmanifest']) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
  assert.match(html, /<title>Image to PNG[^<]*SignStudio[^<]*<\/title>/);
});
