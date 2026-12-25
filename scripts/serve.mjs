// A tiny local server for development: npm start, then open http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +(process.env.PORT || 8080), types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
createServer(async (q, s) => { try { const p = path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = path.join(root, p.endsWith('/') ? p + 'index.html' : p); if (!f.startsWith(root + path.sep)) throw 0; const d = await readFile(f); s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); s.end(d); } catch { s.writeHead(404); s.end('Not found'); } }).listen(port, '127.0.0.1', () => console.log(`Mini Civilization is at http://localhost:${port}`));
