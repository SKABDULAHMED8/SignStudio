import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const ROOT = new URL('../../', import.meta.url);
const read = path => readFile(new URL(path, ROOT), 'utf8');
const oneH1 = html => html.split('<h1').length - 1;

test('SEO and GEO: each static page uses one H1 for each active view and a canonical URL', async () => {
  const pages = [
    ['index.html', 'https://skabdulahmed8.github.io/SignStudio/'],
    ['photo-tools.html', 'https://skabdulahmed8.github.io/SignStudio/photo-tools.html'],
    ['pdf-editor.html', 'https://skabdulahmed8.github.io/SignStudio/pdf-editor.html'],
    ['about.html', 'https://skabdulahmed8.github.io/SignStudio/about.html']
  ];
  const home = await read('index.html');
  const cleanerStart = home.indexOf('data-panel="cleaner"');
  const cleanerEnd = home.indexOf('data-panel="convert"', cleanerStart);
  assert.ok(cleanerStart >= 0 && cleanerEnd > cleanerStart, 'Signature Maker view exists');
  const cleaner = home.slice(cleanerStart, cleanerEnd);
  assert.ok(home.includes('<h1>Work with your files.'), 'home view has an H1');
  assert.ok(cleaner.includes('<h1>Signature Maker</h1>'), 'Signature Maker view has an H1');
  assert.equal(oneH1(await read('photo-tools.html')), 1, 'photo tools has one page H1');
  const pdf = await read('pdf-editor.html');
  assert.ok(pdf.includes('<h1>Make every placement precise.</h1>'), 'PDF upload view has an H1');
  assert.ok(pdf.includes('<h1 class="visually-hidden" id="workspace-title">PDF editing workspace</h1>'), 'PDF workspace has an H1');
  assert.equal(oneH1(await read('about.html')), 1, 'About page has one page H1');

  for (const [path, canonical] of pages) {
    const html = await read(path);
    assert.ok(html.includes('rel="canonical" href="' + canonical + '"'), path + ' canonical URL');
    assert.match(html, /<meta name="description" content="[^"]{70,160}">/, path + ' has a useful meta description');
    assert.match(html, /<meta name="robots" content="index,follow,max-image-preview:large">/, path + ' is explicitly indexable');
  }
});

test('SEO and GEO: homepage provides answer-first product facts in a semantic HTML table', async () => {
  const html = await read('index.html');
  assert.match(html, /<p class="lead">SignStudio is a free browser-based toolset for handwritten signature PNGs, flat-background image cleanup and PDF form filling\./);
  assert.match(html, /<table class="fact-table">[\s\S]*?<thead>[\s\S]*?<tbody>/);
  for (const fact of ['24 MB', '8 megapixels', '99 MB', 'edge', 'cryptographic signatures']) {
    assert.ok(html.toLowerCase().includes(fact.toLowerCase()), 'homepage fact: ' + fact);
  }
  assert.match(html, /href="\.\/about\.html"/);
  assert.match(html, /Product details reviewed <time datetime="2026-12-14">14 December 2026<\/time>/);
});

test('SEO and GEO: visible maintainer statement matches valid Person JSON-LD', async () => {
  const about = await read('about.html');
  const blocks = [...about.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1);
  const graph = JSON.parse(blocks[0][1])['@graph'];
  const person = graph.find(item => item['@type'] === 'Person');
  assert.ok(person);
  assert.equal(person.name, 'SHAIK ABDUL AHMED');
  assert.equal(person.url, 'https://github.com/SKABDULAHMED8');
  assert.match(about, /maintained by <a href="https:\/\/github\.com\/SKABDULAHMED8">SHAIK ABDUL AHMED<\/a>/);
  assert.match(about, /files are processed in browser memory/i);
  assert.match(about, /does not apply cryptographic digital certificates/i);
  assert.match(about, /does not use AI object segmentation/i);
});

test('SEO: product subpages have page-specific social metadata and truthful capabilities', async () => {
  const photo = await read('photo-tools.html');
  assert.match(photo, /<meta property="og:title" content="Image to PNG &amp; Background Remover \| SignStudio">/);
  assert.match(photo, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(photo, /does not use AI object recognition or semantic person segmentation/i);
  assert.match(photo, /24 MB and 8 megapixels/);

  const pdf = await read('pdf-editor.html');
  assert.match(pdf, /<title>Free PDF Editor &amp; Handwritten Signature Tool \| SignStudio<\/title>/);
  assert.match(pdf, /<meta property="og:title"/);
  assert.match(pdf, /does not edit existing PDF text or apply cryptographic signatures/i);
  assert.match(pdf, /99 MB/);
});

test('SEO discovery assets include About page and keep the correct project-site path', async () => {
  const sitemap = await read('public/sitemap.xml');
  const llms = await read('public/llms.txt');
  const docs = await read('docs/SEO-AEO-GEO.md');
  assert.match(sitemap, /<loc>https:\/\/skabdulahmed8\.github\.io\/SignStudio\/about\.html<\/loc>/);
  assert.match(llms, /About, maintainer and product limits: https:\/\/skabdulahmed8\.github\.io\/SignStudio\/about\.html/);
  assert.match(docs, /origin-level URL/);
  assert.match(docs, /llms\.txt is not needed for Google Search/);
});
