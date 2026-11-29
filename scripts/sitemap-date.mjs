// Sets every <lastmod> in a sitemap to the build date (YYYY-MM-DD, UTC), so the
// deployed sitemap always reflects when the site was last built.
export function stampSitemap(xml, date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return xml.replace(/<lastmod>[^<]*<\/lastmod>/g, `<lastmod>${day}</lastmod>`);
}

/** Vite plugin: rewrites dist/sitemap.xml with today's date after the build. */
export function sitemapDatePlugin() {
  let outDir;
  return {
    name: 'signstudio-sitemap-date',
    apply: 'build',
    configResolved(config) { outDir = config.build.outDir.startsWith('/') ? config.build.outDir : `${config.root}/${config.build.outDir}`; },
    async closeBundle() {
      const { readFile, writeFile } = await import('node:fs/promises');
      const file = `${outDir}/sitemap.xml`;
      await writeFile(file, stampSitemap(await readFile(file, 'utf8')));
    }
  };
}
