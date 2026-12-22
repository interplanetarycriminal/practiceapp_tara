#!/usr/bin/env node
'use strict';
/* tools/icons.js: the app's mark, a lit paper lamp on indigo.
 *
 *   node tools/icons.js     writes icons/*.svg and, with Playwright installed, every PNG
 *
 * Not part of tools/build.js: the drawing changes about never, and PNGs need a browser. */

const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', 'icons');

/* the lamp is drawn in a 512 box, centred on 256,262 and inside the 80% circle maskable icons keep */
const LAMP = `
  <path d="M256 74v62" stroke="#f7f0e1" stroke-width="9" stroke-linecap="round"/>
  <rect x="211" y="130" width="90" height="27" rx="7" fill="#f7f0e1"/>
  <path d="M256 154c74 0 119 46 119 107s-45 107-119 107-119-46-119-107 45-107 119-107z" fill="#f2c46d"/>
  <ellipse cx="256" cy="264" rx="88" ry="92" fill="#f7dc8f"/><ellipse cx="256" cy="268" rx="52" ry="60" fill="#fdf1c0"/>
  <g fill="none" stroke="#c98a3a" stroke-opacity=".62" stroke-width="6" stroke-linecap="round">
    <path d="M168 194q88 26 176 0"/><path d="M141 237q115 28 230 0"/><path d="M141 284q115 28 230 0"/><path d="M168 328q88 24 176 0"/>
  </g>
  <path d="M186 188c-34 36-38 104-4 142" fill="none" stroke="#fffaf0" stroke-opacity=".8" stroke-width="9" stroke-linecap="round"/>
  <rect x="211" y="364" width="90" height="25" rx="7" fill="#f7f0e1"/>
  <path d="M256 389v44M238 389v27M274 389v27" stroke="#f0a58f" stroke-width="8" stroke-linecap="round"/>`;

/* flat paper layers, no gradients: they stay crisp at 16px and make small PNGs */
const GLOW = '<circle cx="256" cy="256" r="232" fill="#262b54"/><circle cx="256" cy="256" r="196" fill="#343863"/><circle cx="256" cy="256" r="164" fill="#4d4a68"/>';

const STARS = '<g fill="#f7f0e1" fill-opacity=".8"><circle cx="112" cy="128" r="5"/><circle cx="408" cy="112" r="6"/><circle cx="430" cy="372" r="4.5"/><circle cx="88" cy="372" r="5"/></g>';

function svg(kind) {
  const r = kind === 'any' ? 112 : 0;
  const lamp = kind === 'any' ? `<g transform="translate(256 256) scale(1.1) translate(-256 -254)">${LAMP}</g>`
    : `<g transform="translate(256 256) scale(.98) translate(-256 -254)">${LAMP}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${r}" fill="#1c2140"/>${GLOW}${STARS}${lamp}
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
