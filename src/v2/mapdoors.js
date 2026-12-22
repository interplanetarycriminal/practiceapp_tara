/* src/v2/mapdoors.js: the concept map's node panel gets two doors, "Watch the film" and
   "Hold it in 3D", for every idea that has them (intuition/nodes/index.json). They open in the
   viewer. (The panel's own "Open this idea" link is part of the map payload.) */

'use strict';

var BYLAB = null, loading = null;

function load() {
  if (BYLAB) return Promise.resolve();
  if (!loading) loading = fetch('intuition/nodes/index.json')
    .then(function (r) { return r.ok ? r.json() : { nodes: [] }; }).catch(function () { return { nodes: [] }; })
    .then(function (j) { BYLAB = {}; (j.nodes || []).forEach(function (n) { BYLAB[String(n.label).toLowerCase()] = n; }); });
  return loading;
}

function door(doc, text, path, css) {
  var a = doc.createElement('a');
  var u = new URL(document.baseURI); u.hash = 'view/' + path;
  a.href = u.href; a.target = '_top'; a.textContent = text;
  a.setAttribute('style', 'display:inline-flex;align-items:center;gap:6px;min-height:44px;box-sizing:border-box;padding:6px 14px;border-radius:999px;font:700 14px/1.2 system-ui,sans-serif;text-decoration:none;' + css);
  a.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); e.stopPropagation();
    APP.navigate('view/' + path);
  });
  return a;
}

function decorate(doc) {
  var panel = doc.getElementById('panel');
  if (!panel || !BYLAB || panel.querySelector('.nf-doors')) return;
  var h = panel.querySelector('.pname'), n = h && BYLAB[h.textContent.trim().toLowerCase()];
  if (!n || !(n.film || n.object)) return;
  var row = doc.createElement('div');
  row.className = 'nf-doors';
  row.setAttribute('style', 'display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 4px');
  if (n.film) row.appendChild(door(doc, '▶ Watch the film', 'intuition/' + n.film, 'background:#1c2140;color:#f7e3a0'));
  if (n.object) row.appendChild(door(doc, 'Hold it in 3D', 'objects/' + n.object, 'background:#f7f0e1;color:#1c2140;border:2px solid #1c2140'));
  var at = panel.querySelector('.plain') || h;
  at.parentNode.insertBefore(row, at.nextSibling);
}

APP.frames.onLoad(function (f, d) {
  var panel = f.dataset.frameKey === 'map' && d && d.getElementById('panel');
  if (!panel) return;
  load().then(function () {
    new MutationObserver(function () { decorate(d); }).observe(panel, { childList: true });
    decorate(d);
  });
});
