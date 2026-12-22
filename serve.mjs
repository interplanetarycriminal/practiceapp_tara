#!/usr/bin/env node
/* Run TARA from this folder: node serve.mjs [port] [--no-open]
 *
 * Nothing to install, nothing sent anywhere: it only answers this computer (127.0.0.1).
 * Your progress belongs to the address, so the port stays the same from one day to the next. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const FIRST = Number(args.find((a) => /^\d+$/.test(a))) || 8437;
const SHOW = !args.includes('--no-open');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.py': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.woff2': 'font/woff2', '.wasm': 'application/wasm',
  /* sent as they are, never as Content-Encoding: the app unpacks them itself */
  '.gz': 'application/gzip', '.zip': 'application/zip', '.whl': 'application/zip'
};

function answer(req, res) {
  const stop = (code) => { res.writeHead(code, { 'Content-Type': 'text/plain', 'Content-Length': 0 }); res.end(); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return stop(405);
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0].split('#')[0]); } catch (e) { return stop(400); }
  if (rel.includes('\0') || rel.split(/[\\/]/).some((p) => p.startsWith('.'))) return stop(404);
  let file = path.join(ROOT, rel);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return stop(404);
  fs.stat(file, (err, st) => {
    if (!err && st.isDirectory()) {
      if (!rel.endsWith('/')) { res.writeHead(301, { Location: './' + path.basename(rel) + '/', 'Content-Length': 0 }); return res.end(); }
      file = path.join(file, 'index.html');
      return fs.stat(file, (e2, s2) => (e2 ? stop(404) : send(s2)));
    }
    return err ? stop(404) : send(st);
  });
  function send(st) {
    const when = st.mtime.toUTCString();
    const head = { 'Last-Modified': when, 'Cache-Control': 'no-cache' };
    if (req.headers['if-modified-since'] === when) { res.writeHead(304, head); return res.end(); }
    res.writeHead(200, { ...head, 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  }
}

function open(url) {
  if (!SHOW) return;
  const [cmd, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(cmd, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

/* true when this app is already being served on the port */
function isUs(port) {
  return new Promise((ok) => {
    const r = http.get({ host: '127.0.0.1', port, path: '/manifest.json', timeout: 1500 }, (res) => {
      let s = ''; res.on('data', (d) => { s += d; }).on('end', () => { try { ok(JSON.parse(s).short_name === 'TARA'); } catch (e) { ok(false); } });
    });
    r.on('error', () => ok(false)).on('timeout', () => { r.destroy(); ok(false); });
  });
}

function listen(port) {
  return new Promise((ok, no) => { const s = http.createServer(answer); s.once('error', no); s.listen(port, '127.0.0.1', () => ok(s)); });
}

let up = false;
for (let port = FIRST; port < FIRST + 20 && !up; port++) {
  const url = `http://localhost:${port}/`;
  try { await listen(port); } catch (e) {
    if (e.code !== 'EADDRINUSE' && e.code !== 'EACCES') throw e;
    if (await isUs(port)) { console.log('TARA is already running at ' + url); open(url); up = true; }
    continue;
  }
  up = true;
  console.log(`\n  TARA is running at  ${url}\n\n  Keep this window open while you learn. Ctrl+C stops it.\n`);
  if (port !== FIRST) console.log(`  (Port ${FIRST} was busy. Progress is kept per address, so progress saved there will not show here.)\n`);
  open(url);
}
if (!up) { console.error(`No free port between ${FIRST} and ${FIRST + 19}.`); process.exit(1); }
