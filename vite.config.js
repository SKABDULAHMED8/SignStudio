import {defineConfig} from 'vite';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {sitemapDatePlugin} from './scripts/sitemap-date.mjs'; // stampSitemap: build date in dist/sitemap.xml
const rootDir=dirname(fileURLToPath(import.meta.url));
export default defineConfig({base:'/SignStudio/',plugins:[sitemapDatePlugin()],publicDir:'public',worker:{format:'es'},build:{target:'es2022',sourcemap:false,cssCodeSplit:true,rollupOptions:{input:{main:resolve(rootDir,'index.html'),pdfEditor:resolve(rootDir,'pdf-editor.html'),photoTools:resolve(rootDir,'photo-tools.html'),about:resolve(rootDir,'about.html')},output:{manualChunks(id){if(id.includes('pdfjs-dist'))return'pdf-renderer';if(id.includes('pdf-lib'))return'pdf-writer';}}}},resolve:{alias:{'@':resolve(rootDir,'src')}}});
