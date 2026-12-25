// Packs the whole game into one HTML file that opens with a double click, no server needed.
// Usage: npm run build   (needs esbuild: npm install)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => readFileSync(path.join(root, f), 'utf8');
const js = (await build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none' })).outputFiles[0].text;
const css = read('css/style.css').replace(/url\(\.\.\/([^)]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(path.join(root, f)).toString('base64')})`);
const html = read('index.html').replace('<link rel="stylesheet" href="css/style.css">', () => `<style>\n${css}</style>`).replace('<script type="module" src="src/main.js"></script>', () => `<script>\n/* Includes three.js, MIT License, https://threejs.org/license */\n${js.replace(/<\/script/g, '<\\/script')}</script>`);
if (html.includes('src="src/') || html.includes('href="css/')) throw new Error('Something was not packed into the page.');
mkdirSync(path.join(root, 'dist'), { recursive: true }); writeFileSync(path.join(root, 'dist/mini-civilization.html'), html); console.log(`dist/mini-civilization.html, ${(html.length / 1024 / 1024).toFixed(2)} MB`);
