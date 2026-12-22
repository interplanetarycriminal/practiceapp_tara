/* app/standing.js: "Where this stands". The field moves, so an idea can carry a dated note saying what people use now,
   where research is heading, what is safe to skip and, if older lessons had it wrong, what changed. The words live in
   the `now` field of intuition/nodes/<id>.json (docs/IDEA-SPEC.md) and freshness/claims/ keeps the facts behind them honest. */
import { el } from './ui.js';

const ROWS = [['was', 'What changed'], ['use', 'Use now'], ['emerging', 'Emerging'], ['skip', 'Skip']];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The block for one storyboard, or '' when it has no note. */
export function standing(sp) {
  const n = sp && sp.now; if (!n) return '';
  const [y, m] = n.asof.split('-');
  const links = (n.sources || []).flatMap((s, i) => [i ? ', ' : '', el('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.title)]);
  return el('section.standing', { 'aria-label': 'Where this stands' },
    el('p.kick', 'where this stands, ' + MONTHS[m - 1] + ' ' + y),
    el('dl.www', { style: { margin: '8px 0 12px' } }, ROWS.filter(([k]) => n[k]).map(([k, name]) => el('div', { style: { 'grid-template-columns': '112px 1fr', gap: '12px' } }, el('dt', name), el('dd', n[k])))),
    links.length ? el('p.fine', 'Checked against ', links, '.') : '');
}
