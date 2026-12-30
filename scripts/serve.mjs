// Tiny static file server (no dependencies): `npm start` opens http://127.0.0.1:8080. Also used by the browser test.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

export function createServer(root) {
  return http.createServer(async (req, res) => {
    try {
      const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
      const file = resolve(join(root, path.endsWith('/') ? `${path}index.html` : path));
      if (!file.startsWith(resolve(root))) throw new Error('outside root');
      res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
      res.end(await readFile(file));
    } catch { res.writeHead(404); res.end('not found'); }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  createServer(join(fileURLToPath(import.meta.url), '..', '..')).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
}
