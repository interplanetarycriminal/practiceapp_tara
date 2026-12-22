/* app/lessons/kit.js: the pictures. Each one is a thing you work with your hands, drawn from a small state S.
   A picture is made once and then only updated, so nothing moves from where it was remembered.
   Every picture lives on a board 640 units wide and 520 high; at() places things on it in those units. */
import { el } from '../ui.js';

export const n = (v, d = 2) => { if (!isFinite(v)) return v > 0 ? '∞' : '−∞'; const s = (+v.toFixed(d)).toString(); return s === '-0' ? '0' : s.replace('-', '−'); };
/* the same number as Python would want it: 2. rather than 2, and a real minus sign */
export const py = (v) => { const s = n(v).replace('−', '-'); return /\./.test(s) ? s : s + '.'; };
export const pct = (v) => (v > 0 && v < .01 ? '<1' : Math.round(v * 100)) + '%';
export const dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0);
export const softmax = (a) => { const m = Math.max(...a), e = a.map((v) => Math.exp(v - m)), s = e.reduce((x, y) => x + y, 0); return e.map((v) => v / s); };
const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, props = {}, ...kids) { const e = document.createElementNS(NS, tag); for (const k in props) e.setAttribute(k, props[k]); e.append(...kids); return e; }

/* a board: units, a layer of lines underneath, and things placed on top */
export function board(host) {
  const box = el('div.lb'), lines = svg('svg', { viewBox: '0 0 640 520', class: 'lb-lines', 'aria-hidden': 'true' }); box.append(lines); host.append(box);
  const at = (node, x, y, w, h) => { node.style.left = x / 6.4 + '%'; node.style.top = y / 5.2 + '%'; if (w) node.style.width = w / 6.4 + '%'; if (h) node.style.height = h / 5.2 + '%'; node.classList.add('lb-at'); box.append(node); return node; };
  const line = (props) => { const p = svg('path', { fill: 'none', 'stroke-linecap': 'round', ...props }); lines.append(p); return p; };
  return { box, lines, at, line };
}
export const paper = (cls, ...kids) => el('div.pap' + (cls ? '.' + cls : ''), ...kids);
const hide = (node, off) => { node.classList.toggle('off', !!off); if ('inert' in node) node.inert = !!off; };

/* one dial: a slider with its number on top */
export function dial(label, get, put, { min = -3, max = 3, step = .1 } = {}) {
  const val = el('b'), inp = el('input', { type: 'range', min, max, step, 'aria-label': label }); inp.oninput = () => put(+inp.value);
  const node = el('div.dial', val, inp);
  return { node, inp, up() { const v = get(); val.textContent = n(v, 3); inp.value = v; inp.setAttribute('aria-valuetext', n(v)); } };
}
/* a count with - and + */
function count(label, get, put, max = 6) {
  const val = el('b'), less = el('button', { 'aria-label': 'One fewer ' + label, onclick: () => put(Math.max(0, get() - 1)) }, '−'), more = el('button', { 'aria-label': 'One more ' + label, onclick: () => put(Math.min(max, get() + 1)) }, '+');
  const node = el('div.count_', less, val, more); return { node, less, more, up(on) { val.textContent = n(get()); node.classList.toggle('fixed', !on); less.disabled = more.disabled = !on; } };
}

/* ------------------------------------------------------------------ the desk: a grid of dials
   Columns are what was noticed, rows are questions. x [2], w [[2],[2]], rows 1 or 2, edit: counts can change,
   want + pen: a person's score and the penalty, back 0..3: how far the blame has walked, second: 0 off, 1 stacked, 2 with a bend. */
export const miss = (S, x = S.x, want = S.want) => { const s = dot(S.w[0], x), e = s - want; return { s, e, pen: e * e, rate: 2 * e, blame: x.map((v) => 2 * e * v) }; };
export const stack = (S) => { const h = S.w.map((r) => dot(r, S.x)), one = [0, 1].map((j) => S.w[0][j] - S.w[1][j]); return { h, plain: h[0] - h[1], bent: Math.max(0, h[0]) - Math.max(0, h[1]), one, single: dot(one, S.x) }; };
export function desk(host, S, set) {
  const B = board(host), CX = [250, 412], names = ['unbacked claims', 'sources'];
  const wires = [0, 1].map((r) => [0, 1].map((c) => B.line({ class: 'wire' })));
  const heads = CX.map((x, c) => { const k = count(names[c], () => S.x[c], (v) => set({ x: S.x.map((q, i) => (i === c ? v : q)), touched: (S.touched || 0) + 1 })); B.at(paper('cream.head', el('small', names[c]), k.node), x, 62, 148); return k; });
  const row = (r) => {
    const tag = B.at(el('div.rowname', el('b', ['Worry', 'Helpful'][r]), el('i.sym', ['W[0]', 'W[1]'][r])), 88, 0, 120);
    const cells = CX.map((x, c) => { const d = dial(`${['Worry', 'Helpful'][r]} dial for ${names[c]}`, () => S.w[r][c], (v) => set({ w: S.w.map((q, i) => (i === r ? q.map((z, j) => (j === c ? v : z)) : q)) }), S.range), prod = el('small'), blame = el('div.blame'); const node = B.at(paper('slate.cell', d.node, prod), x, 0, 148); B.at(blame, x, 0, 150); return { d, prod, blame, node }; });
    const out = B.at(el('div.out', el('b')), 568, 0, 92), rate = B.at(el('div.rate'), 568, 0, 120); return { tag, cells, out, rate };
  };
  const R = [row(0), row(1)];
  const judge = B.at(paper('butter.judge', el('small', 'a person said'), el('b')), 510, 392, 118), pen = B.at(paper('pink.judge', el('small', 'penalty'), el('b'), el('small.calc')), 510, 470, 118);
  const sum = B.at(el('div.sumline'), 320, 0, 600), sum2 = B.at(el('div.sumline.two'), 320, 0, 620);
  const other = B.at(paper('cream.reply'), 190, 432, 330);
  return function up() {
    const two = S.rows === 2, Y = two ? [198, 326] : [226, 226], back = S.back || 0, m = S.want == null ? null : miss(S), h = S.w.map((r) => dot(r, S.x));
    heads.forEach((k) => k.up(!!S.edit));
    R.forEach((q, r) => {
      const off = r && !two; hide(q.tag, off); hide(q.out, off); q.tag.style.top = q.out.style.top = Y[r] / 5.2 + '%'; q.out.firstChild.textContent = n(h[r]); q.out.classList.toggle('bent', S.second === 2 && h[r] < 0);
      hide(q.rate, off || back < 1 || !m); q.rate.style.top = (Y[r] - 66) / 5.2 + '%'; if (m) q.rate.textContent = back ? `×${n(m.rate)}` : '';
      q.cells.forEach((c, j) => {
        hide(c.node, off); c.node.style.top = Y[r] / 5.2 + '%'; c.d.up(); c.d.inp.disabled = !!S.lock || (r === 0 && S.lock0); c.prod.textContent = `${n(S.x[j])} × ${n(S.w[r][j])} = ${n(S.x[j] * S.w[r][j])}`;
        hide(c.blame, off || back < 2 || !m); c.blame.style.top = (Y[r] + 76) / 5.2 + '%';
        if (m && back >= 2) { const b = m.blame[j], o = S.other && S.otherOn ? miss(S, S.other.x, S.other.want).blame[j] : 0; c.blame.innerHTML = back < 3 ? `rate <b>×${n(S.x[j])}</b>` : S.otherOn ? `${n(b)} ${o < 0 ? '−' : '+'} ${n(Math.abs(o))} = <b>${n(b + o)}</b>` : `blame <b>${n(b)}</b>`; }
        const p = wires[r][j]; p.setAttribute('d', `M${CX[j] + 70} ${Y[r]}H${j ? 522 : CX[1] - 70}`); p.style.opacity = off ? 0 : 1; p.classList.toggle('back', back >= 2 && !off); p.style.strokeWidth = 5;
      });
    });
    hide(judge, S.want == null); hide(pen, S.want == null);
    if (m) { judge.children[1].textContent = n(S.want); pen.children[1].textContent = n(m.pen, 4); pen.children[2].textContent = `${n(m.e)} × ${n(m.e)}`; pen.classList.toggle('zero', m.pen < 1e-4); }
    hide(other, !S.other); if (S.other) { const o = miss(S, S.other.x, S.other.want); other.innerHTML = `<small>the second reply: ${S.other.x[0]} claim, ${S.other.x[1]} sources</small><b>scores ${n(o.s)}, a person said ${n(S.other.want)}</b><small class="calc">blame ${n(o.blame[0])} and ${n(o.blame[1])}</small>`; }
    hide(sum, S.other || (two && !S.second)); sum.style.left = S.want == null ? '50%' : '33%'; hide(sum2, !S.second);
    if (S.second) {
      const k = stack(S), a = S.second === 2 ? k.h.map((v) => Math.max(0, v)) : k.h, last = a[0] - a[1], same = Math.abs(last - k.single) < 1e-9;
      sum.style.top = 428 / 5.2 + '%'; sum2.style.top = 484 / 5.2 + '%';
      sum.innerHTML = `<small>two layers${S.second === 2 ? ' with a bend' : ''}</small> ${n(a[0])} minus ${n(a[1])} = <b>${n(last)}</b>`; sum2.innerHTML = `<small>one layer, dials ${n(k.one[0])} and ${n(k.one[1])}</small> <b class="${same ? 'same' : 'differ'}">${n(k.single)}</b>`;
    } else if (!two) { sum.style.top = (S.want == null ? 400 : 432) / 5.2 + '%'; sum.innerHTML = `${n(S.x[0] * S.w[0][0])} ${S.x[1] * S.w[0][1] < 0 ? '−' : '+'} ${n(Math.abs(S.x[1] * S.w[0][1]))} = <b>${n(h[0])}</b>`; }
  };
}

/* ------------------------------------------------------------------ the valley: every setting of two dials at once
   p [a,b] where you stand, trail [[a,b]..], replies [{x,want}], use: which reply the arrow listens to, fog, lr, drag */
const V = { x0: 90, y0: 22, w: 520, h: 416, a: [-1.5, 4.5], b: [-2.8, 2.0] };
const vx = (a) => V.x0 + (a - V.a[0]) / (V.a[1] - V.a[0]) * V.w, vy = (b) => V.y0 + (V.b[1] - b) / (V.b[1] - V.b[0]) * V.h;
export const penAt = (S, p) => S.replies.reduce((t, r) => t + (dot(p, r.x) - r.want) ** 2, 0) / S.replies.length;
export const slopeAt = (r, p) => { const e = dot(p, r.x) - r.want; return r.x.map((v) => 2 * e * v); };
export const stepFrom = (S, p, r) => slopeAt(r, p).map((g, i) => p[i] - S.lr * g);
export function valley(host, S, set) {
  const B = board(host), cv = el('canvas.vmap', { width: 260, height: 208, tabindex: 0, role: 'application', 'aria-label': 'A map of every setting of the two dials. Arrow keys move you.' }); B.at(cv, V.x0 + V.w / 2, V.y0 + V.h / 2, V.w, V.h);
  const over = svg('svg', { viewBox: '0 0 640 520', class: 'lb-lines top', 'aria-hidden': 'true' }); B.box.append(over);
  const defs = svg('defs'), rg = svg('radialGradient', { id: 'vfog', gradientUnits: 'userSpaceOnUse', r: 105 }, svg('stop', { offset: '35%', 'stop-color': '#1c2140', 'stop-opacity': 0 }), svg('stop', { offset: '100%', 'stop-color': '#1c2140', 'stop-opacity': .97 })); defs.append(rg);
  const clip = svg('clipPath', { id: 'vclip' }, svg('rect', { x: V.x0, y: V.y0, width: V.w, height: V.h, rx: 10 })); defs.append(clip); over.append(defs);
  const g = svg('g', { 'clip-path': 'url(#vclip)' }), fog = svg('rect', { x: V.x0, y: V.y0, width: V.w, height: V.h, fill: 'url(#vfog)' }), path = svg('path', { class: 'trail' }), dots = svg('g'), arrow = svg('path', { class: 'vstep' }), me = svg('circle', { r: 13, class: 'me' }); g.append(fog, path, dots, arrow, me); over.append(g);
  const tick = (x, y, t, a = 'middle', c = '') => { const e = svg('text', { x, y, 'text-anchor': a, class: 'tick ' + c }); e.textContent = t; over.append(e); };
  for (let a = -1; a <= 4; a++) tick(vx(a), V.y0 + V.h + 22, n(a)); for (let b = -2; b <= 2; b++) tick(V.x0 - 12, vy(b) + (b === 2 ? 16 : 6), n(b), 'end');
  tick(V.x0 + V.w, V.y0 + V.h + 46, 'claims dial →', 'end', 'ax'); const yl = svg('text', { class: 'tick ax', transform: `translate(30 ${V.y0 + 4}) rotate(-90)`, 'text-anchor': 'end' }); yl.textContent = 'sources dial →'; over.append(yl);
  const read = B.at(el('div.vread'), 238, 486, 440); let drawn = '';
  const paint = () => {
    const key = JSON.stringify(S.replies); if (key === drawn) return; drawn = key; const c = cv.getContext('2d'), im = c.createImageData(260, 208), stops = [[255, 224, 130], [242, 178, 104], [200, 110, 120], [104, 78, 140], [44, 50, 98]];
    for (let j = 0; j < 208; j++) for (let i = 0; i < 260; i++) { const p = penAt(S, [V.a[0] + (i + .5) / 260 * (V.a[1] - V.a[0]), V.b[1] - (j + .5) / 208 * (V.b[1] - V.b[0])]); let k = Math.min(3.999, Math.floor(Math.sqrt(p) / 8 * 14) / 14 * 4 + .0001); if (p < .03) k = 0; const q = Math.floor(k), f = k - q, o = (j * 260 + i) * 4; for (let z = 0; z < 3; z++) im.data[o + z] = stops[q][z] + (stops[q + 1][z] - stops[q][z]) * f; im.data[o + 3] = 255; }
    c.putImageData(im, 0, 0);
  };
  const put = (e) => { if (!S.drag) return; const r = cv.getBoundingClientRect(), q = (v) => Math.round(v * 20) / 20; set({ p: [q(V.a[0] + (e.clientX - r.left) / r.width * (V.a[1] - V.a[0])), q(V.b[1] - (e.clientY - r.top) / r.height * (V.b[1] - V.b[0]))], trail: [], took: 0 }); };
  cv.onpointerdown = (e) => { if (S.drag) { cv.setPointerCapture(e.pointerId); put(e); } }; cv.onpointermove = (e) => { if (e.buttons) put(e); };
  cv.onkeydown = (e) => { const d = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (d && S.drag) { e.preventDefault(); e.stopPropagation(); set({ p: S.p.map((v, i) => +(v + d[i]).toFixed(3)), trail: [], took: 0 }); } };
  return function up() {
    paint(); cv.style.touchAction = S.drag ? 'none' : ''; cv.style.cursor = S.drag ? 'crosshair' : ''; fog.style.opacity = S.fog ? 1 : 0; const X = vx(S.p[0]), Y = vy(S.p[1]); rg.setAttribute('cx', X); rg.setAttribute('cy', Y);
    const all = [...S.trail, S.p]; path.setAttribute('d', all.map((p, i) => (i ? 'L' : 'M') + vx(p[0]).toFixed(1) + ' ' + vy(p[1]).toFixed(1)).join('')); dots.replaceChildren(...S.trail.map((p) => svg('circle', { cx: vx(p[0]), cy: vy(p[1]), r: 5, class: 'was' })));
    me.setAttribute('cx', X); me.setAttribute('cy', Y); const to = stepFrom(S, S.p, S.replies[S.use || 0]); arrow.setAttribute('d', S.arrow ? `M${X} ${Y}L${vx(to[0])} ${vy(to[1])}` : '');
    const s = dot(S.p, S.replies[0].x), pen = penAt(S, S.p); read.innerHTML = `<b>${n(S.p[0])}</b> and <b>${n(S.p[1])}</b>${S.replies.length === 1 ? ` · score <b>${n(s)}</b>` : ''} · penalty <b class="${pen < .01 ? 'same' : ''}">${n(pen)}</b>`;
  };
}

/* ------------------------------------------------------------------ the row of words: one asks, the others hold up tags
   q [2] the question, show: tags | match | shares | note, calm: divide by √2, peek: null | none | before | after, tempt */
export const WORDS = [{ w: 'agent', k: [1, 3], v: [10, 0], c: '#f2c46d' }, { w: 'deleted', k: [0, 0], v: [0, 0], c: '#b9e3cc' }, { w: 'file', k: [3, 0], v: [0, 10], c: '#7fb2f0' }, { w: 'it', k: [0, 0], v: [0, 0], c: '#f7f0e1' }];
export function look(S) {
  const div = S.calm === false ? 1 : Math.SQRT2, raw = WORDS.map((d) => dot(d.k, S.q)), sc = raw.map((v) => v / div); if (S.peek == null) return { raw, sc, sh: softmax(sc), fut: 0, sum: 1 };
  const f = S.tempt / div; if (S.peek === 'before') return { raw, sc, sh: softmax(sc), fut: 0, sum: 1 };
  const all = softmax([...sc, f]), sh = all.slice(0, 4); return { raw, sc, sh, fut: S.peek === 'none' ? all[4] : 0, sum: S.peek === 'none' ? 1 : 1 - all[4] };
}
export const blend = (S) => { const { sh } = look(S); return [0, 1].map((j) => WORDS.reduce((t, d, i) => t + sh[i] * d.v[j], 0)); };
export function seats(host, S, set) {
  const B = board(host), PX = [72, 196, 320, 444], arcs = [...WORDS, 0].map(() => B.line({ class: 'arc' }));
  const book = B.at(el('div.carry', el('small'), el('div.bar')), 320, 42, 600), segs = [...WORDS.map((d) => el('i', { style: { background: d.c } })), el('i', { style: { background: '#e8747c' } })]; book.lastChild.append(...segs);
  const cols = WORDS.map((d, i) => { const card = B.at(paper(i === 3 ? 'butter.word' : 'cream.word', el('b', i === 3 ? '“it”' : d.w)), PX[i], 236, 112), tag = B.at(el('div.tag'), PX[i], 290, 122), sc = B.at(el('div.match'), PX[i], 334, 122), sh = B.at(el('div.share', el('b'), el('i')), PX[i], 382, 112); sh.lastChild.style.background = d.c; return { card, tag, sc, sh }; });
  const next = B.at(paper('pink.word', el('b')), 572, 236, 118), nsc = B.at(el('div.match'), 572, 334, 122), nsh = B.at(el('div.share', el('b'), el('i')), 572, 382, 112); nsh.lastChild.style.background = '#e8747c';
  const ask = B.at(el('div.askrow'), 320, 464, 610), dials = [0, 1].map((j) => { const d = dial(['how much “it” looks for a thing', 'how much “it” looks for a doer'][j], () => S.q[j], (v) => set({ q: S.q.map((z, i) => (i === j ? v : z)) }), { min: -2, max: 3, step: .5 }); ask.append(el('label', el('span', j ? 'a doer' : 'a thing'), d.node)); return d; }); ask.prepend(el('span.lead', '“it” is looking for'));
  const tempt = dial('how good a match the hidden word is', () => S.tempt, (v) => set({ tempt: v, dragged: 1 }), { min: -2, max: 12, step: .5 }), trow = B.at(el('div.askrow', el('span.lead', 'pull of the hidden word'), el('label', tempt.node)), 320, 464, 610);
  return function up() {
    const r = look(S), on = { tags: 1, match: 2, shares: 3, note: 4 }[S.show], P = S.peek != null, all = [...r.sh, r.fut], X = [...PX, 572];
    arcs.forEach((p, i) => { const a = 444, b = X[i], w = all[i], h = i === 3 ? 60 : Math.min(120, 46 + Math.abs(a - b) * .24); p.setAttribute('d', i === 3 ? 'M430 208C404 130 484 130 458 208' : `M${a} 208C${a} ${208 - h} ${b} ${208 - h} ${b} 208`); p.style.strokeWidth = on >= 3 ? 1.5 + w * 24 : 0; p.style.opacity = on >= 3 && (i < 4 || (P && w)) ? .35 + w * .6 : 0; p.style.stroke = i < 4 ? WORDS[i].c : '#e8747c'; });
    cols.forEach((c, i) => { const d = WORDS[i]; c.tag.innerHTML = S.nums ? `k = [${d.k.join(', ')}]` : `thing <b>${d.k[0]}</b><br>doer <b>${d.k[1]}</b>`; hide(c.sc, on < 2); c.sc.innerHTML = S.nums && S.calm !== false ? `${n(r.raw[i])} / √2 = <b>${n(r.sc[i])}</b>` : `match <b>${n(r.raw[i])}</b>`; hide(c.sh, on < 3); c.sh.firstChild.textContent = pct(r.sh[i]); c.sh.lastChild.style.width = Math.max(1, r.sh[i] * 100) + '%'; });
    hide(next, !P); hide(nsh, !P); hide(nsc, !P || S.peek === 'before'); nsc.innerHTML = S.nums ? `${n(S.tempt)} / √2 = <b>${n(S.tempt / Math.SQRT2)}</b>` : `match <b>${n(S.tempt)}</b>`; next.classList.toggle('hid', S.peek === 'before'); next.firstChild.textContent = S.peek === 'before' ? 'covered' : 'was'; nsh.firstChild.textContent = S.peek === 'after' ? 'gone' : S.peek === 'before' ? '0%' : pct(r.fut); nsh.lastChild.style.width = r.fut * 100 + '%';
    hide(book, on < 4 && !P); book.firstChild.textContent = P ? `the shares add up to ${pct(r.sum)}` : S.nums ? `shares @ V = [${blend(S).map((v) => n(v)).join(', ')}]` : 'what “it” now carries'; segs.forEach((s, i) => { s.style.width = (on >= 4 || P ? all[i] * 100 : 0) + '%'; });
    hide(ask, P); hide(trow, !P); dials.forEach((d) => { d.up(); d.inp.disabled = !!S.lock; }); tempt.up();
  };
}

/* ------------------------------------------------------------------ the staircase: who may read whom. cover: 16 of 0/1 */
export const STAIR = ['agent', 'deleted', 'file', 'it'], NEXT = ['deleted', 'file', 'it', 'was'];
export const stairOk = (S) => S.cover.every((v, i) => !!v === (i % 4 > Math.floor(i / 4)));
export function stairs(host, S, set) {
  const B = board(host), X = (c) => 232 + c * 92, Y = (r) => 138 + r * 84; B.at(el('div.axis', 'the word being read →'), 370, 28, 400);
  STAIR.forEach((w, i) => { B.at(el('div.axis.w', el('b', w)), X(i), 72, 100); B.at(el('div.axis.r', el('b', w), el('small', 'must guess “' + NEXT[i] + '”')), 100, Y(i), 176); });
  const cells = S.cover.map((_, i) => { const r = Math.floor(i / 4), c = i % 4, b = el('button.sqr', { onclick: () => set({ cover: S.cover.map((v, j) => (j === i ? 1 - v : v)) }) }); return B.at(b, X(c), Y(r), 84, 76); }); const say = B.at(el('div.sumline'), 320, 484, 620);
  return function up() {
    cells.forEach((b, i) => { const r = Math.floor(i / 4), c = i % 4, v = S.cover[i]; b.classList.toggle('cov', !!v); b.textContent = v ? (S.nums ? '−∞' : 'covered') : S.nums ? 'score' : 'open'; b.setAttribute('aria-pressed', String(!!v)); b.setAttribute('aria-label', `“${STAIR[r]}” reading “${STAIR[c]}”`); });
    const left = S.cover.filter((v, i) => i % 4 > Math.floor(i / 4) && !v).length, over = S.cover.filter((v, i) => i % 4 <= Math.floor(i / 4) && v).length; say.innerHTML = over ? 'One of those is allowed: a word may read itself and anything before it.' : left ? `<b>${left}</b> ${left === 1 ? 'peek' : 'peeks'} still open` : '<b class="same">Nobody can peek</b>';
  };
}

/* ------------------------------------------------------------------ refreshers: two arrows, one curve, three shares */
export function arrows(host, S, set) {
  const B = board(host), c = [320, 218], u = 49, over = svg('svg', { viewBox: '0 0 640 520', class: 'lb-lines live' }); B.box.append(over);
  const P = (p) => [c[0] + p[0] * u, c[1] - p[1] * u]; for (let i = -4; i <= 4; i++) over.append(svg('path', { d: `M${c[0] + i * u} 22V414M124 ${c[1] + i * u}H516`, class: i ? 'gridl' : 'gridl zero' }));
  const arr = (cls) => { const l = svg('path', { class: 'vec ' + cls }), h = svg('path', { class: 'vech ' + cls }); over.append(l, h); return (p) => { const [x, y] = P(p), a = Math.atan2(y - c[1], x - c[0]), t = (d, r) => `${x + Math.cos(a + d) * r} ${y + Math.sin(a + d) * r}`; l.setAttribute('d', `M${c[0]} ${c[1]}L${x - Math.cos(a) * 14} ${y - Math.sin(a) * 14}`); h.setAttribute('d', dot(p, p) ? `M${x} ${y}L${t(2.6, 26)}L${t(-2.6, 26)}Z` : ''); }; };
  const A = arr('blue'), G = arr('gold'), knob = svg('circle', { r: 30, class: 'grab', tabindex: 0, role: 'application', 'aria-label': 'The gold arrow. Arrow keys move its tip.' }); over.append(knob);
  const drag = (e) => { const r = over.getBoundingClientRect(), q = (v) => Math.max(-4, Math.min(4, Math.round(v * 2) / 2)); set({ b: [q(((e.clientX - r.left) / r.width * 640 - c[0]) / u), q((c[1] - (e.clientY - r.top) / r.height * 520) / u)] }); };
  over.onpointerdown = (e) => { over.setPointerCapture(e.pointerId); drag(e); }; over.onpointermove = (e) => { if (e.buttons) drag(e); };
  knob.onkeydown = (e) => { const d = { ArrowLeft: [-.5, 0], ArrowRight: [.5, 0], ArrowUp: [0, .5], ArrowDown: [0, -.5] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); set({ b: S.b.map((v, i) => Math.max(-4, Math.min(4, v + d[i]))) }); } };
  const sum = B.at(el('div.sumline'), 320, 462, 630);
  return function up() { A(S.a); G(S.b); const [x, y] = P(S.b); knob.setAttribute('cx', x); knob.setAttribute('cy', y); sum.innerHTML = `<span class="cb">${n(S.a[0])}</span> × <span class="cg">${n(S.b[0])}</span> + <span class="cb">${n(S.a[1])}</span> × <span class="cg">${n(S.b[1])}</span> = <b>${n(dot(S.a, S.b))}</b>`; };
}
export function curve(host, S, set) {
  const B = board(host), X = (s) => 60 + s / 6.4 * 540, Y = (p) => 400 - p / 16 * 360, over = svg('svg', { viewBox: '0 0 640 520', class: 'lb-lines live' }); B.box.append(over);
  let d = ''; for (let s = -.0; s <= 6.01; s += .1) d += (d ? 'L' : 'M') + X(s) + ' ' + Y((s - 2) ** 2); over.append(svg('path', { d: `M60 400H610`, class: 'gridl zero' }), svg('path', { d, class: 'crv' }));
  for (let s = 0; s <= 6; s++) { const t = svg('text', { x: X(s), y: 426, class: 'tick', 'text-anchor': 'middle' }); t.textContent = s; over.append(t); } const ax = svg('text', { x: 610, y: 366, class: 'tick ax', 'text-anchor': 'end' }); ax.textContent = 'score →'; const ay = svg('text', { x: 66, y: 34, class: 'tick ax' }); ay.textContent = '↑ penalty'; over.append(ax, ay);
  const tan = svg('path', { class: 'tan' }), me = svg('circle', { r: 15, class: 'me' }); over.append(tan, me);
  const drag = (e) => { const r = over.getBoundingClientRect(); set({ s: Math.max(0, Math.min(6, Math.round(((e.clientX - r.left) / r.width * 640 - 60) / 540 * 6.4 * 10) / 10)) }); }; over.onpointerdown = (e) => { over.setPointerCapture(e.pointerId); drag(e); }; over.onpointermove = (e) => { if (e.buttons) drag(e); };
  const sl = dial('the score', () => S.s, (v) => set({ s: v }), { min: 0, max: 6, step: .1 }); sl.node.classList.add('wide'); B.at(sl.node, 200, 474, 300); const read = B.at(el('div.vread'), 480, 482, 260);
  return function up() { const p = (S.s - 2) ** 2, k = 2 * (S.s - 2), x = X(S.s), y = Y(p); me.setAttribute('cx', x); me.setAttribute('cy', y); const w = Math.min(.9, 2.2 / Math.max(1, Math.abs(k) / 2)); tan.setAttribute('d', `M${X(S.s - w)} ${Y(p - k * w)}L${X(S.s + w)} ${Y(p + k * w)}`); sl.up(); read.innerHTML = `penalty <b>${n(p)}</b> · slope <b>${n(k)}</b>`; };
}
export function shares(host, S, set) {
  const B = board(host), C = ['#7fb2f0', '#f2c46d', '#7fd6a2'], X = [130, 320, 510], cols = X.map((x, i) => { const pc = B.at(el('div.big'), x, 0, 140), bar = B.at(el('i.col', { style: { background: C[i] } }), x, 0, 110), d = dial(`score ${i + 1}`, () => S.s[i], (v) => set({ s: S.s.map((z, j) => (j === i ? v : z)) }), { min: -5, max: 5, step: 1 }); B.at(paper('slate.cell', el('small', 'score'), d.node), x, 440, 170); return { pc, bar, d }; });
  return function up() { const p = softmax(S.s); cols.forEach((c, i) => { const h = Math.max(3, p[i] * 290); c.bar.style.height = h / 5.2 + '%'; c.bar.style.top = (350 - h / 2) / 5.2 + '%'; c.pc.style.top = (330 - h) / 5.2 + '%'; c.pc.textContent = pct(p[i]); c.d.up(); }); };
}
