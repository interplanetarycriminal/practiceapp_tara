#!/usr/bin/env node
'use strict';
/* tools/icons.js: the app's mark, a centre-of-mass mark, the target engineers put on crash-test rigs.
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
  <rect width="512" height="512" rx="${r}" fill="#123041"/>
  <g transform="translate(256 256) scale(${k})"><circle r="158" fill="none" stroke="#f3f7f8" stroke-width="30"/>
  <path d="M0 0V-122A122 122 0 0 1 122 0ZM0 0V122A122 122 0 0 1-122 0Z" fill="#ff7a33"/></g>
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
