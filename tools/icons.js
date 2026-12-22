#!/usr/bin/env node
'use strict';
/* tools/icons.js: the app's mark: one black control on a yellow case, with a red mark on what moves.
 *
 *   node tools/icons.js     writes icons/*.svg and, with Playwright installed, every PNG
 *
 * Not part of tools/build.js: the drawing changes about never, and PNGs need a browser. */

const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', 'icons');

/* flat shapes on a 512 box, inside the 80% circle maskable icons keep */
function svg(kind) {
  const r = kind === 'any' ? 96 : 0, k = kind === 'any' ? 1.06 : 0.9;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${r}" fill="#ffc91f"/>
  <g transform="translate(256 256) scale(${k})"><circle r="172" cy="10" fill="#1b1a17" opacity=".18"/><circle r="168" fill="#fbfaf6"/><circle r="146" fill="#1b1a17"/>
  <path d="M66 -84L34 -43" stroke="#ff5a36" stroke-width="32" stroke-linecap="round"/></g>
</svg>
`;
}

(async () => {
  fs.writeFileSync(path.join(DIR, 'icon.svg'), svg('any'));
  let pw = null;
  try { pw = require('playwright'); } catch (e) { console.log('icons/icon.svg written. Playwright is not installed, so the PNGs were left alone.'); return; }
  const b = await pw.chromium.launch();
  const p = await b.newPage();
  const jobs = [['icon-192.png', 192, 'any'], ['icon-512.png', 512, 'any'], ['icon-maskable-192.png', 192, 'maskable'],
    ['icon-maskable-512.png', 512, 'maskable'], ['apple-touch-icon.png', 180, 'maskable'], ['favicon-32.png', 32, 'any']];
  for (const [name, size, kind] of jobs) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(kind)}`);
    await p.screenshot({ path: path.join(DIR, name), omitBackground: true });
    console.log('icons/' + name);
  }
  await b.close();
})();
