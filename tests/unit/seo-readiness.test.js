import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const ROOT = new URL('../../', import.meta.url);
const text = path => readFile(new URL(path, ROOT), 'utf8');
const stripTags = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&rsquo;|’/g, "'").replace(/\s+/g, ' ').trim();
const normalise = value => String(value).replace(/’/g, "'").replace(/\s+/g, ' ').trim();

function homePanel(html) {
  const start = html.indexOf('data-panel="home"');
  assert.ok(start >= 0, 'home panel exists');
  const next = html.indexOf('data-panel="', start + 10);
  return html.slice(start, next < 0 ? undefined : next);
}

test('seo: FAQPage JSON-LD is valid and matches the FAQ shown on Home', async () => {
  const html = await text('index.html');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => match[1]);
  assert.ok(blocks.length > 0, 'structured data exists');
  const items = blocks.flatMap(block => {
    const data = JSON.parse(block);
    const list = Array.isArray(data) ? data : data['@graph'] ?? [data];
    return list;
  });
  const faq = items.find(item => item['@type'] === 'FAQPage');
  assert.ok(faq, 'FAQPage structured data exists');
  assert.ok(Array.isArray(faq.mainEntity) && faq.mainEntity.length >= 4, 'at least four questions');
  const visible = normalise(stripTags(homePanel(html)));
  for (const entry of faq.mainEntity) {
    assert.equal(entry['@type'], 'Question');
    assert.equal(entry.acceptedAnswer?.['@type'], 'Answer');
    assert.ok(visible.includes(normalise(entry.name)), `question shown on Home: ${entry.name}`);
    assert.ok(visible.includes(normalise(entry.acceptedAnswer.text)), `answer shown on Home: ${entry.name}`);
  }
});

test('seo: manifest lists a maskable icon and the file exists', async () => {
  const manifest = JSON.parse(await text('public/site.webmanifest'));
  const maskable = manifest.icons.find(icon => String(icon.purpose ?? '').split(/\s+/).includes('maskable'));
  assert.ok(maskable, 'a maskable icon is listed');
  assert.match(maskable.src, /^\/SignStudio\//, 'icon path uses the GitHub Pages base path');
  const file = 'public/' + maskable.src.replace(/^\/SignStudio\//, '');
  assert.ok((await stat(new URL(file, ROOT))).size > 0, file + ' exists');
  const png = await readFile(new URL(file, ROOT));
  const [width, height] = maskable.sizes.split('x').map(Number);
  assert.equal(png.readUInt32BE(16), width, 'maskable icon width matches manifest');
  assert.equal(png.readUInt32BE(20), height, 'maskable icon height matches manifest');
});
