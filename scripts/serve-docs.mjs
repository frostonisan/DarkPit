import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, relative, extname, sep } from 'node:path';
import { buildHitboxes } from './build-hitboxes.mjs';

const root = resolve('docs');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.webm': 'video/webm' };
let port = Number(process.argv[2]) || 4173;
// L'atelier local ne peut modifier qu'un préréglage d'une créature existante.
// Les chargements CSS et les enregistrements se succèdent pour éviter deux écritures.
let pending = Promise.resolve();
function syncHitboxes(change) {
  const task = pending.then(() => buildHitboxes({ root, change }));
  pending = task.catch(() => {});
  return task;
}
const server = createServer(async (req, res) => {
  try {
    let path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    const rel = relative(root, path);
    if (rel === '..' || rel.startsWith('..' + sep)) { res.writeHead(403).end(); return; }
    const settings = path === resolve(root, 'js/debug/hitboxSettings.json');
    const local = ['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host);
    if (req.method === 'POST' && settings) {
      if (!local || req.headers.origin !== 'http://' + req.headers.host
        || req.headers['content-type'] !== 'application/json') return res.writeHead(403).end();
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 500000) return res.writeHead(413).end();
      }
      try {
        await syncHitboxes(JSON.parse(body));
        return res.writeHead(204).end();
      } catch (error) {
        return res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end(error.message);
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    if (settings && local) res.setHeader('X-DarkPit-Hitboxes', 'local');
    if (path === resolve(root, 'css/monstre-hitbox.css')) {
      try { await syncHitboxes(); }
      catch (error) {
        // Garder le dernier CSS valide disponible si un PNG est en cours de copie.
        console.error('Hitbox non actualisées :', error.message);
      }
    }
    if ((await stat(path)).isDirectory()) path = resolve(path, 'index.html');
    res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(await readFile(path));
  } catch { res.writeHead(404).end(); }
});
server.on('error', error => {
  if (error.code === 'EADDRINUSE' && port < 4273) { server.listen(++port, '127.0.0.1'); return; }
  console.error(error); process.exit(1);
});
server.on('listening', () => console.log(`http://127.0.0.1:${port}/`));
server.listen(port, '127.0.0.1');
