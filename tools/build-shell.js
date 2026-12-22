#!/usr/bin/env node
'use strict';
/* tools/build-shell.js: builds the library, the long-form reader the app embeds.
 *
 *   node tools/build-shell.js            write everything below
 *   node tools/build-shell.js --check    write nothing; exit 1 when what is on disk is out of step
 *
 * Emits
 *   library.html               the document (from src/shell/library.tpl.html)
 *   next.html                  a redirect, for links to the address the library had before
 *   shell/app.<hash>.css       brand + src/shell, src/sections and src/v2 css
 *   shell/app.<hash>.js        the modules, one IIFE each
 *   shell/brand-scoped.css     the brand for pages that keep their own :root tokens
 *   shell/fonts/*, shell/img/* copies of src/brand/fonts/ and src/brand/img/
 *
 * window.__MANIFEST (which assets/*.gz file holds which payload) is read out of classic.html; the
 * payload files themselves are written by tools/timeless.js and never touched here.
 *
 * Node >= 18, no dependencies, no network. Deterministic: same inputs, same bytes. Fails loudly:
 * a missing input, a module that does not parse, a payload that is not on disk -> exit 1.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);

function die(msg) {
  console.error('\nbuild-shell: FATAL: ' + msg + '\n');
  process.exit(1);
}
const warnings = [];
function warn(m) { warnings.push(m); }

const QUIET = args.indexOf('--quiet') >= 0;
const CHECK = args.indexOf('--check') >= 0;
for (const a of args) if (a !== '--quiet' && a !== '--check') die('unknown option ' + a);
const OUT = 'library.html';
const REDIRECT = 'next.html';
const V1_DOC = 'classic.html';   /* where the payload manifest lives */

const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const abs = (r) => path.join(ROOT, r);
const exists = (r) => fs.existsSync(abs(r));
const readText = (r) => fs.readFileSync(abs(r), 'utf8');
const sha = (buf, n) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, n || 10);
const written = new Map();                       /* path -> bytes; written, or compared by --check, at the end */
function writeOut(r, data) { written.set(r, Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8')); }
function listDir(r, test) {
  if (!exists(r)) return [];
  return fs.readdirSync(abs(r), { withFileTypes: true })
    .filter((d) => d.isFile() && !d.name.startsWith('.') && (!test || test(d.name)))
    .map((d) => d.name)
    .sort();
}

/* ------------------------------------------------------- 1. V1's document -- */

if (!exists(V1_DOC)) die(V1_DOC + ' is missing');
const v1html = readText(V1_DOC);
const mm = /<script>window\.__MANIFEST=(\[[\s\S]*?\]);<\/script>/.exec(v1html);
if (!mm) die(V1_DOC + ' carries no window.__MANIFEST');
let MANIFEST;
try { MANIFEST = JSON.parse(mm[1]); } catch (e) { die('window.__MANIFEST in ' + V1_DOC + ' is not JSON: ' + e.message); }
if (!Array.isArray(MANIFEST) || !MANIFEST.length) die('window.__MANIFEST in ' + V1_DOC + ' is empty');
for (const m of MANIFEST) {
  if (!m || !m.key || !m.file) die('a __MANIFEST entry has no key/file: ' + JSON.stringify(m));
  if (!exists(m.file)) die('payload ' + m.key + ' points at ' + m.file + ', which is not on disk');
}
if (MANIFEST.length !== 76) warn('expected 76 payloads in ' + V1_DOC + ', found ' + MANIFEST.length);

/* ------------------------------------------------------------- 2. CSS ---- */

const V2_ORDER = ['chrome', 'viewer', 'library'];

/* src/v2/*.<ext> in their one order, then the rest alphabetically.
   Files starting with "_" or "." and *.test.js are not bundled. */
function v2Files(ext) {
  const all = listDir('src/v2', (n) => n.endsWith('.' + ext) && !n.startsWith('_') && !/\.test\.js$/.test(n));
  const named = V2_ORDER.map((b) => b + '.' + ext).filter((n) => all.indexOf(n) >= 0);
  const rest = all.filter((n) => named.indexOf(n) < 0);
  return named.concat(rest).map((n) => 'src/v2/' + n);
}

const CSS_FILES = [
  'src/brand/fonts.css', 'src/brand/tokens.css', 'src/brand/components.css',
  'src/shell/shell.css', 'src/sections/frames.css', 'src/sections/cases.css', 'src/sections/drill.css'
].concat(v2Files('css'));

const BRAND_FONTS = 'src/brand/fonts/';
const BRAND_IMG = 'src/brand/img/';

/* Every relative url() is resolved against its own source file, then re-pointed
   from shell/app.<hash>.css: brand fonts -> fonts/<f>, brand images -> img/<f>,
   anything else in the repo -> ../<path>. data:, http(s): and #ids are left alone. */
function rewriteUrls(css, fromRel) {
  const dir = path.posix.dirname(fromRel);
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (whole, q, u) => {
    const url = u.trim();
    if (/^(data:|https?:|\/\/|#|about:|blob:)/i.test(url)) return whole;
    if (url.charAt(0) === '/') die(fromRel + ' uses a root-absolute url(' + url + '); every URL must be relative');
    const m = /^([^?#]*)(.*)$/.exec(url);
    const target = path.posix.normalize(path.posix.join(dir, m[1]));
    if (target.indexOf('..') === 0) die(fromRel + ': url(' + url + ') points outside the repo');
    let out;
    if (target.indexOf(BRAND_FONTS) === 0) out = 'fonts/' + target.slice(BRAND_FONTS.length);
    else if (target.indexOf(BRAND_IMG) === 0) out = 'img/' + target.slice(BRAND_IMG.length);
    else out = '../' + target;
    if (!exists(target)) warn(fromRel + ': url(' + url + ') -> ' + target + ' is not on disk');
    return 'url("' + out + m[2] + '")';
  });
}

const cssParts = [];
const cssUsed = [];
for (const f of CSS_FILES) {
  if (!exists(f)) { warn('css: ' + f + ' is missing — skipped'); continue; }
  const t = rewriteUrls(readText(f), f);
  cssParts.push('/* ===== ' + f + ' ===== */\n' + t.replace(/\s+$/, '') + '\n');
  cssUsed.push(f);
}
if (!cssUsed.length) die('no CSS at all');
const CSS = cssParts.join('\n');

/* -------------------------------------------------------------- 3. JS ---- */

const JS_FILES = [
  ['src/shell/shell.js', true],
  ['src/shell/search.js', true],
  ['src/shell/review.js', true],
  ['src/sections/packs.js'], ['src/sections/demos.js'], ['src/sections/plan.js'],
  ['src/sections/sprint.js'], ['src/sections/manual.js'], ['src/sections/map.js'],
  ['src/sections/cases.js'], ['src/sections/drill.js']
].concat(v2Files('js').map((f) => [f]));

const jsParts = [];
const jsUsed = [];
for (const [f, required] of JS_FILES) {
  if (!exists(f)) {
    if (required) die('required module ' + f + ' is missing');
    warn('js: ' + f + ' is missing — skipped');
    continue;
  }
  const src = readText(f);
  const wrapped = '/* ===== ' + f + ' ===== */\n;(function(){\n' + src.replace(/\s+$/, '') + '\n})();\n';
  try {
    new vm.Script(wrapped, { filename: f });
  } catch (e) {
    const where = (e.stack || '').split('\n')[0];
    die('js: ' + f + ' does not parse: ' + e.message + '\n  ' + where);
  }
  jsParts.push(wrapped);
  jsUsed.push(f);
}
const JS = jsParts.join('\n');

/* ------------------------------------------------------- 4. shell/ files -- */

const cssFile = 'shell/app.' + sha(CSS) + '.css';
const jsFile = 'shell/app.' + sha(JS) + '.js';

const fontFiles = listDir(BRAND_FONTS.slice(0, -1)).map((n) => [BRAND_FONTS + n, 'shell/fonts/' + n]);
const imgFiles = listDir(BRAND_IMG.slice(0, -1)).map((n) => [BRAND_IMG + n, 'shell/img/' + n]);
if (!fontFiles.length) warn('src/brand/fonts/ is empty — the shell falls back to system fonts');

/* shell/brand-scoped.css: the brand for pages that keep their own :root tokens
   (the Films, 3D and Lab pages define --paper/--ink/--accent/... themselves), so
   the brand's tokens apply only inside an element with class "fu-scope". A stable
   name with no hash: those pages link ../shell/brand-scoped.css.
   = fonts.css + tokens.css (its three root selectors moved onto .fu-scope) + components.css. */
const SCOPED_FILE = 'shell/brand-scoped.css';
const SCOPE_RULES = [
  [/:root\s*\{/g, '.fu-scope {', ':root {'],
  [/:root:not\(\[data-theme="light"\]\)\s*\{/g, ':root:not([data-theme="light"]) .fu-scope {', ':root:not([data-theme="light"]) {'],
  [/:root\[data-theme="dark"\]\s*\{/g, ':root[data-theme="dark"] .fu-scope {', ':root[data-theme="dark"] {']
];
let SCOPED = null;
(function () {
  const parts = ['src/brand/fonts.css', 'src/brand/tokens.css', 'src/brand/components.css'];
  const missing = parts.filter((f) => !exists(f));
  if (missing.length === parts.length) { warn('src/brand/ has no css — ' + SCOPED_FILE + ' not written'); return; }
  if (missing.length) die(SCOPED_FILE + ' needs ' + missing.join(', '));
  let tokens = readText('src/brand/tokens.css');
  for (const [re, to, name] of SCOPE_RULES) {
    const n = (tokens.match(re) || []).length;
    if (n !== 1) die('src/brand/tokens.css: expected one "' + name + '" rule to scope for ' + SCOPED_FILE + ', found ' + n);
    tokens = tokens.replace(re, to);
  }
  /* nothing may stay on :root itself, or the scoped file would repaint the host page */
  const re = /:root[^{};]*\{/g;
  let m;
  while ((m = re.exec(tokens))) {
    if (m[0].indexOf('.fu-scope') < 0) die('src/brand/tokens.css: "' + m[0] + '" would stay unscoped in ' + SCOPED_FILE);
  }
  const head = '/* ' + SCOPED_FILE + ' — generated by tools/build-shell.js from src/brand/. Do not edit.\n' +
    '   The brand for pages that keep their own :root tokens: put class="fu-scope" on the\n' +
    '   element that should use the brand (tokens apply inside it only). */\n';
  SCOPED = head + [
    ['src/brand/fonts.css', readText('src/brand/fonts.css')],
    ['src/brand/tokens.css (scoped to .fu-scope)', tokens],
    ['src/brand/components.css', readText('src/brand/components.css')]
  ].map(([f, t]) => '/* ===== ' + f + ' ===== */\n' +
    rewriteUrls(t, f.split(' ')[0]).replace(/\s+$/, '') + '\n').join('\n');
})();

/* Theme colour for the browser chrome: the brand's paper, else V1's. */
function token(name, css) {
  const m = new RegExp('--' + name + '\\s*:\\s*(#[0-9a-fA-F]{3,8})\\s*;').exec(css);
  return m ? m[1] : null;
}
const brandTokens = exists('src/brand/tokens.css') ? readText('src/brand/tokens.css') : '';
const THEME_COLOR = token('paper', brandTokens) || '#fbfaf7';
const THEME_COLOR_DARK = (function () {
  const i = brandTokens.search(/prefers-color-scheme:\s*dark|data-theme="?dark/);
  return i >= 0 ? token('paper', brandTokens.slice(i)) : null;
})();

/* --------------------------------------------------------------- 5. HTML -- */

const TPL = 'src/shell/library.tpl.html';
if (!exists(TPL)) die(TPL + ' is missing');
const tpl = readText(TPL);
const titleM = /<title>([\s\S]*?)<\/title>/.exec(tpl);
const TITLE = titleM ? titleM[1].trim() : 'TARA';
let body = tpl.replace(/<title>[\s\S]*?<\/title>\s*/, '');
if (body.indexOf('<!--@BOOT-->') === -1) die(TPL + ' lost its <!--@BOOT--> marker');

const DESC = 'The long-form library of TARA, the alignment path: study packs, demos, films, 3D models, worked cases and the concept map.';
const scriptEsc = (s) => s.replace(/<\/(script)/gi, '<\\/$1');

/* Runs in <head>, before anything paints:
   - window.TARA_SHELL = 'v2': the films and 3D pages look for it on the top window to know that a
     page of ours is around them and that they need no bar of their own;
   - ?embed=1 -> <html data-embed>: only the reading (chrome.css), and the app around the library
     carries the same mark for the pages nested inside it, unless it set its own;
   - the saved theme lands on <html data-theme> before first paint: "light"/"dark" when chosen,
     no attribute to follow the device. */
const HEAD_BOOT = '<script>' + scriptEsc([
  'window.TARA_SHELL="v2";',
  '(function(){var d=document.documentElement;',
  'if(/[?&]embed=1(&|$)/.test(location.search)&&window.parent!==window){d.setAttribute("data-embed","1");',
  'try{if(!window.top.TARA_SHELL)window.top.TARA_SHELL="v2"}catch(e){}}',
  'var p=null;try{p=localStorage.getItem("tara.v2.theme")}catch(e){}',
  'if(p==="light"||p==="dark")d.setAttribute("data-theme",p);else p="auto";',
  'd.setAttribute("data-theme-pref",p);',
  '})();'
].join('')) + '</' + 'script>';

/* window.__MANIFEST_DOC: where a fresh manifest lives when a payload file named
   here has gone (a deploy renamed it); APP.payload re-reads it once and retries. */
const BODY_DATA = '<script>' + scriptEsc(
  'window.__MANIFEST=' + JSON.stringify(MANIFEST) + ';' +
  'window.__MANIFEST_DOC=' + JSON.stringify(V1_DOC) + ';'
) + '</' + 'script>';

/* The worker, when the library is opened on its own (inside the app, the app registers it). */
const SW_REG = '<script type="module">if (!document.documentElement.hasAttribute("data-embed")) ' +
  'import("./shared/pwa.js").then((m) => m.register()).catch(() => {});</' + 'script>';

/* The same small reset V1's document carries, so the sections render as in V1. */
const RESET = 'html{color-scheme:light dark}body{margin:0;font:14px/1.5 ui-sans-serif,system-ui,' +
  '-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}' +
  'img{max-width:100%}[hidden]{display:none!important}';

const preloads = fontFiles
  .filter(([, out]) => /ibm-plex-sans-latin-(400|600)-normal/.test(out))
  .map(([, out]) => '<link rel="preload" href="' + out + '" as="font" type="font/woff2" crossorigin>');

body = body.replace('<!--@BOOT-->', () => [
  BODY_DATA,
  '<script src="' + jsFile + '"></script>',
  SW_REG
].join('\n'));

const HTML = [
  '<!doctype html>',
  '<html lang="en">',
  '<head>',
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
  '<title>' + TITLE + '</title>',
  '<meta name="description" content="' + DESC.replace(/"/g, '&quot;') + '">',
  '<meta name="theme-color" content="' + THEME_COLOR + '"' + (THEME_COLOR_DARK ? ' media="(prefers-color-scheme: light)"' : '') + '>',
  THEME_COLOR_DARK ? '<meta name="theme-color" content="' + THEME_COLOR_DARK + '" media="(prefers-color-scheme: dark)">' : null,
  '<link rel="manifest" href="manifest.json">',
  '<link rel="icon" href="icons/icon.svg" type="image/svg+xml">',
  '<link rel="icon" href="icons/icon-192.png" sizes="192x192" type="image/png">',
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="TARA">',
  HEAD_BOOT,
  '<style>' + RESET + '</style>',
  preloads.join('\n') || null,
  '<link rel="stylesheet" href="' + cssFile + '">',
  '</head>',
  '<body>',
  body.trim(),
  '</body>',
  '</html>',
  ''
].filter((x) => x != null).join('\n');

/* ------------------------------------------------------------ 6. write ---- */

/* next.html was the library's address (and before that a preview): old links keep their place. */
const GONE = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>The library moved · TARA</title>\n' +
  '<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="noindex">\n' +
  '<script>location.replace("library.html" + location.search + location.hash);</' + 'script>\n' +
  '<meta http-equiv="refresh" content="1;url=library.html">\n</head>\n' +
  '<body><p>The library is at <a href="library.html">library.html</a>.</p></body>\n</html>\n';

writeOut(cssFile, CSS);
writeOut(jsFile, JS);
if (SCOPED) writeOut(SCOPED_FILE, SCOPED);
for (const [from, to] of fontFiles.concat(imgFiles)) writeOut(to, fs.readFileSync(abs(from)));
writeOut(OUT, HTML);
writeOut(REDIRECT, GONE);

const stale = [];
for (const [f, buf] of written) if (!exists(f) || !fs.readFileSync(abs(f)).equals(buf)) stale.push(f);
const extra = ['shell', 'shell/fonts', 'shell/img'].flatMap((d) => listDir(d).map((n) => d + '/' + n)).filter((f) => !written.has(f));

if (CHECK) {
  if (stale.length || extra.length) {
    for (const f of stale) console.error('  out of step: ' + f);
    for (const f of extra) console.error('  left over:   ' + f);
    console.error('build-shell --check: FAILED. Run node tools/build.js');
    process.exit(1);
  }
  if (!QUIET) console.log('build-shell --check: ' + OUT + ' is in step with its sources (' + MANIFEST.length + ' payloads)');
  process.exit(0);
}
for (const f of stale) { fs.mkdirSync(path.dirname(abs(f)), { recursive: true }); fs.writeFileSync(abs(f), written.get(f)); }
for (const f of extra) fs.rmSync(abs(f));

if (!QUIET) {
  const kb = (n) => (n / 1024).toFixed(0) + ' KB';
  console.log('build-shell: ' + OUT + ' ' + kb(Buffer.byteLength(HTML)) + ', ' + cssFile + ' ' + kb(Buffer.byteLength(CSS)) + ', ' +
    jsFile + ' ' + kb(Buffer.byteLength(JS)) + ' (' + jsUsed.length + ' modules); ' + stale.length + ' written, ' + extra.length + ' removed');
  for (const w of warnings) console.log('  ! ' + w);
}
