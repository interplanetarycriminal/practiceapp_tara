/* Crisp HTML labels over the city. Every label is a real button with a number badge pinned to its place, and a name
   that unrolls to one side when there is room. Badges are placed first, names after, most important first, so nothing
   ever overlaps and nothing jumps about. */
const CSS = `
.tw{position:absolute;inset:0;overflow:hidden;background:#1c2140;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;font-family:var(--font-ui,"Nunito",system-ui,sans-serif);contain:strict}
.tw.is-drag{cursor:grabbing}.tw.is-hot{cursor:pointer}
.tw>canvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .5s}
.tw.is-ready>canvas{opacity:1}
.tw.is-calm>canvas{transition:none}
.tw-pan{position:absolute;inset:0;outline:none}
.tw-pan:focus-visible{box-shadow:inset 0 0 0 3px #b1de38}
.tw-labels{position:absolute;inset:0;pointer-events:none}
.tw-l{position:absolute;left:0;top:0;height:0;width:0;will-change:transform}
.tw-l[hidden]{display:none}
.tw-l.is-ghost{opacity:0}.tw .tw-l.is-ghost button{pointer-events:none}
.tw button{all:unset;box-sizing:border-box;position:absolute;pointer-events:auto;cursor:pointer;display:flex;align-items:center;white-space:nowrap;color:#fdfaf0}
.tw button:focus-visible{outline:3px dashed #b1de38;outline-offset:2px;border-radius:12px}
.tw button .n{flex:none;display:grid;place-items:center;border-radius:99px;font-weight:800;font-variant-numeric:tabular-nums;line-height:1}
.tw button .t{overflow:hidden;font-weight:700;line-height:1}
.tw button.is-left{flex-direction:row-reverse}
.tw button:not(.is-open) .t{display:none}
.tw .tw-week{height:28px;transform:translate(-14px,-14px)}
.tw .tw-week.is-left{transform:translate(calc(-100% + 14px),-14px)}
.tw .tw-week::after{content:"";position:absolute;inset:-8px}
.tw .tw-week .n{width:28px;height:28px;font-size:14px;color:#141a24;background:conic-gradient(var(--hue) var(--p),#8d8fb4 0);box-shadow:0 0 0 2px #141a24,0 3px 0 1px #0d1026;position:relative}
.tw .tw-week .n i{all:unset;position:absolute;inset:4px;border-radius:99px;background:#f7f0e1;display:grid;place-items:center}
.tw .tw-week .t{font-size:13.5px;padding:6px 11px 6px 20px;margin-left:-13px;background:#141a24eb;border-radius:0 99px 99px 0;order:1}
.tw .tw-week .n{z-index:1}
.tw .tw-week.is-left .t{padding:6px 20px 6px 11px;margin:0 -13px 0 0;border-radius:99px 0 0 99px}
.tw .tw-week:hover .t,.tw .tw-week.is-hot .t{background:var(--hue);color:#141a24}
.tw .tw-week.is-now .n i{background:#b1de38}
.tw .tw-act{transform:translate(-50%,-50%);text-transform:none;font-weight:800;font-family:var(--font-label,"Big Shoulders Stencil",Impact,sans-serif);font-size:18px;letter-spacing:.05em;line-height:1;color:var(--hue)!important;padding:4px 9px;background:#141a24a6;border-radius:7px}
.tw .tw-act::after{content:"";position:absolute;inset:-6px}
.tw .tw-act:hover{color:#fdfaf0!important}
.tw .tw-idea{height:20px;transform:translate(-10px,-10px)}
.tw .tw-idea.is-left{transform:translate(calc(-100% + 10px),-10px)}
.tw .tw-idea{pointer-events:none}
.tw .tw-idea .n{width:20px;height:20px;font-size:11px;background:#2b3163;color:#dfe3ff;box-shadow:0 0 0 1.5px #0d1026;z-index:1}
.tw .tw-idea.is-side .n{border-radius:6px;transform:scale(.94)}
.tw .tw-idea.is-done .n{background:#f7e3a0;color:#141a24}
.tw .tw-idea .t{font-size:12.5px;padding:4px 8px 4px 15px;margin-left:-9px;background:#141a24db;border-radius:0 99px 99px 0}
.tw .tw-idea.is-left .t{padding:4px 15px 4px 8px;margin:0 -9px 0 0;border-radius:99px 0 0 99px}
.tw .tw-idea.is-done .t{color:#f7e3a0}
.tw .tw-idea.is-route .n{background:#fdfaf0;color:#141a24}
.tw .tw-idea.is-now .n,.tw .tw-idea.is-now .t{background:#b1de38;color:#141a24}
.tw .tw-idea.is-hot .t{background:#fdfaf0;color:#141a24}
.tw-here{position:absolute;left:-15px;bottom:0;width:30px;height:40px;pointer-events:none}
.tw-here svg{display:block;width:30px;height:40px;overflow:visible;filter:drop-shadow(0 0 7px #b1de38aa)}
.tw:not(.is-calm) .tw-here svg{animation:tw-bob 1.8s cubic-bezier(.45,0,.55,1) infinite alternate}
.tw.is-paused .tw-here svg{animation-play-state:paused}
.tw-here b{position:absolute;left:50%;bottom:44px;transform:translateX(-50%);white-space:nowrap;background:#b1de38;color:#141a24;font-size:12px;font-weight:800;padding:4px 9px;border-radius:99px;box-shadow:0 0 0 2px #141a24}
.tw-here.no-tag b{display:none}
@keyframes tw-bob{from{transform:translateY(0)}to{transform:translateY(-5px)}}
@media (prefers-reduced-motion:reduce){.tw-here svg{animation:none!important}}
.tw.is-small .tw-act{font-size:13.5px;letter-spacing:.03em;padding:3px 6px}
.tw.is-small .tw-week{height:26px}.tw.is-small .tw-week .t{font-size:12.5px}
`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export class Labels {
  constructor(root, L, on) {
    if (!document.getElementById('tw-css')) { const s = document.createElement('style'); s.id = 'tw-css'; s.textContent = CSS; document.head.append(s); }
    this.L = L; this.items = []; this.box = document.createElement('div'); this.box.className = 'tw-labels'; root.append(this.box);
    const add = (kind, key, html, cls, hue, click, hover) => {
      const w = document.createElement('div'), b = document.createElement('button'); w.className = 'tw-l'; w.hidden = true; b.type = 'button'; b.className = cls; b.innerHTML = html; if (hue) b.style.setProperty('--hue', hue); w.append(b); this.box.append(w);
      const it = { kind, key, w, b, x: 0, y: 0, full: 0, side: 1, open: false, shown: false, wants: 0 }; b.addEventListener('click', click);
      if (hover) { b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && hover(true)); b.addEventListener('pointerleave', e => e.pointerType === 'mouse' && hover(false)); b.addEventListener('focus', () => hover(true, b.matches(':focus-visible'))); b.addEventListener('blur', () => hover(false)); }
      this.items.push(it); return it;
    };
    const Wk = L.weeks, big = 28;
    this.acts = L.acts.map((A, a) => { const it = add('act', a, esc(A.name), 'tw-act', A.hue, () => on.act(a)); it.b.setAttribute('aria-label', `Act ${a + 1}: ${A.name}`); return it; });
    this.weeks = Wk.map(W => add('week', W.n, `<span class="n"><i>${W.n}</i></span><span class="t">${esc(W.name)}</span>`, 'tw-week', L.acts[W.act].hue, () => on.week(W.n), h => on.hoverWeek(h ? W.n : null)));
    this.ideas = L.ideas.map(d => add('idea', d.i, `<span class="n">${d.n}</span><span class="t">${esc(d.label)}</span>`, 'tw-idea' + (d.side ? ' is-side' : ''), null, () => on.idea(d.id), (h, key) => on.hoverIdea(h ? d.id : null, key)));
    this.here = document.createElement('div'); this.here.className = 'tw-l'; this.here.hidden = true;
    this.here.innerHTML = '<div class="tw-here" aria-hidden="true"><svg viewBox="0 0 30 40"><path d="M15 38 3.6 20.4a13.2 13.2 0 1 1 22.8 0Z" fill="#b1de38" stroke="#141a24" stroke-width="2.6" stroke-linejoin="round"/><path d="M15 38 3.6 20.4 15 24Z" fill="#8db524"/><path d="m15 7.5 1.9 4.2 4.6.5-3.4 3.1.9 4.5-4-2.3-4 2.3.9-4.5-3.4-3.1 4.6-.5Z" fill="#141a24"/></svg><b>You are here</b></div>';
    this.box.append(this.here); this.pin = this.here.firstChild; this.big = big;
  }
  measure() { // once fonts are in: how wide is each name?
    const hid = this.items.map(i => i.w.hidden); this.items.forEach(i => { i.w.hidden = false; i.b.classList.add('is-open'); });
    this.items.forEach(i => { i.full = Math.ceil(i.b.offsetWidth) + 1; }); this.items.forEach((i, k) => { i.w.hidden = hid[k]; i.b.classList.toggle('is-open', i.open); }); this.tag = 88; this.measured = true;
  }
  progress(done, current, route) {
    const per = this.L.weeks.map(() => 0); this.L.ideas.forEach(d => { const it = this.ideas[d.i], on = done.has(d.id); if (on) per[d.week]++; it.b.classList.toggle('is-done', on); it.b.classList.toggle('is-now', d.id === current); it.b.classList.toggle('is-route', !!route && route.has(d.id)); it.b.setAttribute('aria-label', `${d.n}. ${d.label}${d.side ? ', side street' : ''}${d.id === current ? ', you are here' : on ? ', lit' : ''}`); });
    const now = current && this.L.byId[current]; this.weeks.forEach((it, n) => { const c = this.L.weeks[n].count; it.b.style.setProperty('--p', c ? (per[n] / c * 100).toFixed(1) + '%' : '0%'); it.b.classList.toggle('is-now', !!now && now.week === n); it.b.setAttribute('aria-label', `Week ${n}: ${this.L.weeks[n].name}. ${per[n]} of ${c} lit`); });
  }
  /* place everything for this view. S: {level:'overview'|'week', week, current, hot, hotWeek, route} */
  place(v, S) {
    if (!this.measured) this.measure();
    const L = this.L, R = [], x0 = v.inset.left + 6, x1 = v.w - v.inset.right - 6, y0 = v.inset.top + 6, y1 = v.h - v.inset.bottom - 6, small = v.cw < 560;
    const ok = (r, soft) => { if (r[0] < x0 || r[2] > x1 || r[1] < y0 || r[3] > y1) return false; for (const q of R) if (r[0] < q[2] + 3 && r[2] > q[0] - 3 && r[1] < q[3] + 2 && r[3] > q[1] - 2) return false; if (soft) for (const q of soft) if (r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) return false; return true; };
    const show = new Set(), put = (it, x, y) => { it.x = x; it.y = y; show.add(it); };
    const badge = (it, x, y, s, soft) => { const r = [x - s / 2, y - s / 2, x + s / 2, y + s / 2]; if (!ok(r, soft)) return false; r.it = it; R.push(r); it.rect = r; put(it, x, y); it.next = false; return true; };
    const open = (it, s, soft) => { const r = it.rect; if (!show.has(it)) return false; for (const d of it.side > 0 ? [1, -1] : [-1, 1]) { const q = d > 0 ? [r[0], r[1], r[0] + it.full, r[3]] : [r[2] - it.full, r[1], r[2], r[3]]; const k = R.indexOf(r); R.splice(k, 1); const good = ok(q, soft); if (good) { R.push(q); it.rect = q; it.side = d; it.next = true; return true; } R.push(r); } return false; };
    // the pin goes first: it is never hidden while its lamp is in view
    const cur = S.current && L.byId[S.current]; let pin = false;
    if (cur) { const p = v.project(cur.x, cur.y + (cur.side ? 1.35 : 1.75), cur.z); pin = p.x > x0 - 4 && p.x < x1 + 4 && p.y > y0 + 30 && p.y < y1 + 10; if (pin) { this.here.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; R.push([p.x - 16, p.y - 42, p.x + 16, p.y + 2]); const tag = [p.x - 46, p.y - 70, p.x + 46, p.y - 46], far = S.level === 'overview' && ok(tag); if (far) R.push(tag); this.pin.classList.toggle('no-tag', !far); } }
    this.here.hidden = !pin;
    const wkAt = n => { const m = L.weeks[n].mark, p = v.project(m.x, m.y, m.z + m.d / 2 + .5); return p; };
    if (S.level === 'overview') {
      const order = L.weeks.map(W => W.n).sort((a, b) => (b === cur?.week) - (a === cur?.week) || (b === S.hotWeek) - (a === S.hotWeek) || a - b), s = small ? 26 : 28;
      for (const n of order) { const p = wkAt(n), k = p.k; for (const [dx, dy] of [[0, 0], [0, k * 1.2], [-k * 3, 0], [k * 3, 0], [0, -k * 2.5], [-k * 5, 0], [k * 5, 0]]) if (badge(this.weeks[n], p.x + dx, p.y + dy, s)) break; }
      if (cur) open(this.weeks[cur.week], s); if (S.hotWeek != null) open(this.weeks[S.hotWeek], s);
      const h = small ? 22 : 26; L.acts.forEach((A, a) => { // act names stand off the coast beside their district, or on its edge when there is no sea to spare
        const it = this.acts[a], w = it.full, mid = (A.zf + A.zb) / 2;
        for (const [side, dz] of [[-1, 0], [-1, 4], [1, 0], [-1, -4], [1, 4], [1, -4], ...(a === L.acts.length - 1 ? [[0, A.zb - 13 - A.zf], [0, A.zb - 16 - A.zf]] : []), [0, 0]]) {
          const p = side ? v.project(side < 0 ? A.x0 - 4.6 : A.x1 + 4.6, A.y - 1, mid + dz) : v.project((A.x0 + A.x1) / 2, A.y, A.zf + 1.5 + dz), x = side ? p.x + side * w / 2 : p.x, q = [x - w / 2, p.y - h / 2, x + w / 2, p.y + h / 2], sh = q[0] < x0 ? x0 - q[0] : q[2] > x1 ? x1 - q[2] : 0;
          q[0] += sh; q[2] += sh; if (ok(q)) { R.push(q); put(it, x + sh, p.y); break; }
        }
      });
      if (!small || v.ppu > 11) { // names prefer not to cover a neighbour's landmark
        const marks = L.weeks.map(W => { const m = W.mark, a = v.project(m.x - m.w * .42, W.y, m.z + m.d * .3), b = v.project(m.x + m.w * .42, W.y + m.h * .9, m.z); return [a.x, b.y, b.x, a.y]; });
        for (const n of order) open(this.weeks[n], s, marks) || open(this.weeks[n], s);
      }
      if (S.route) { const end = L.ideas.filter(d => S.route.has(d.id)).pop(), p = v.project(end.x, end.y, end.z), it = this.ideas[end.i]; if (badge(it, p.x, p.y + 10, 20)) open(it, 20); } // where the lit route ends
      if (S.hot) { const d = L.byId[S.hot], p = v.project(d.x, d.y - .1, d.z), it = this.ideas[d.i]; if (badge(it, p.x, p.y + 10, 20)) open(it, 20); }
    } else {
      const lamps = [], s = 20, mine = L.ideas.filter(d => d.week === S.week || (S.route && S.route.has(d.id)) || d.id === S.hot || d.id === S.current || d.id === S.focus), rank = d => (d.id === S.current ? 8 : 0) + (d.id === S.hot ? 4 : 0) + (d.id === S.focus ? 6 : 0) + (S.route?.has(d.id) ? 2 : 0);
      mine.forEach(d => { const p = v.project(d.x, d.y + 1.3, d.z), q = p.k * .24; lamps.push([p.x - q, p.y - q, p.x + q, p.y + q]); }); mine.sort((a, b) => rank(b) - rank(a) || a.i - b.i);
      for (const d of mine) { const p = v.project(d.x, d.y, d.z), it = this.ideas[d.i]; badge(it, p.x, p.y + 9, s) || badge(it, p.x + 9, p.y + 14, s) || badge(it, p.x - 9, p.y + 14, s) || badge(it, p.x + 13, p.y + 4, s) || badge(it, p.x - 13, p.y + 4, s); }
      for (const d of mine) if (rank(d)) open(this.ideas[d.i], s);
      const others = L.weeks.map(W => W.n).filter(n => n !== S.week); for (const n of others) { const p = wkAt(n); badge(this.weeks[n], p.x, p.y, 28); } 
      { const it = this.weeks[S.week], W = L.weeks[S.week], m = W.mark, p = wkAt(S.week), t = v.project(m.x, W.y + m.h, m.z), take = (x, y, soft) => { if (!badge(it, x, y, 28, soft)) return false; if (open(it, 28, soft)) return true; R.splice(R.indexOf(it.rect), 1); show.delete(it); return false; };
const spots = [[p.x, p.y], [p.x, p.y + 12], [p.x, t.y - 14], [p.x - p.k * m.w * .4, t.y - 14], [p.x + p.k * m.w * .25, t.y - 14]];
        spots.some(q => take(q[0], q[1], lamps)) || spots.some(q => take(q[0], q[1])) || badge(it, p.x, p.y, 28); }
      for (const d of mine) if (!rank(d)) open(this.ideas[d.i], s, lamps); for (const n of others) open(this.weeks[n], 28, lamps); for (const d of mine) if (!this.ideas[d.i].next) open(this.ideas[d.i], s);
    }
    // ideas of this week with no room for even a badge stay on the tab order: reaching one brings it forward
    const ghost = it => S.level === 'week' && it.kind === 'idea' && L.ideas[it.key].week === S.week && !show.has(it);
    for (const it of this.items) {
      const gh = ghost(it); if (gh !== !!it.ghost) { it.ghost = gh; it.w.classList.toggle('is-ghost', gh); } if (gh) { const d = L.ideas[it.key], p = v.project(d.x, d.y, d.z); it.x = Math.min(x1, Math.max(x0, p.x)); it.y = Math.min(y1, Math.max(y0, p.y)); it.next = false; }
      const on = gh || show.has(it); if (on !== it.shown) { it.shown = on; it.w.hidden = !on; } if (!on) continue;
      it.w.style.transform = `translate(${it.x.toFixed(1)}px,${it.y.toFixed(1)}px)`;
      if (it.kind !== 'act') { if (it.open !== it.next) { it.open = it.next; it.b.classList.toggle('is-open', it.open); } it.b.classList.toggle('is-left', it.open && it.side < 0); const hot = it.kind === 'week' ? it.key === S.hotWeek : L.ideas[it.key].id === S.hot || L.ideas[it.key].id === S.focus; it.b.classList.toggle('is-hot', hot); it.w.style.zIndex = hot ? 3 : it.kind === 'week' ? 2 : 1; }
    }
    this.rects = R;
  }
  /* which idea's name is under this point? (badges and names let pointers through; the stage picks whatever is nearest) */
  nameAt(p) { const r = (this.rects || []).find(q => p.x >= q[0] && p.x <= q[2] && p.y >= q[1] && p.y <= q[3]), it = r && this.items.find(i => i.kind === 'idea' && i.shown && i.open && i.rect === r); return it ? this.L.ideas[it.key] : null; }
  destroy() { this.box.remove(); }
}
