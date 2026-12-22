/* A small Python editor: a see-through textarea lying on a coloured copy of the same text. No dependencies.
   Tab and Shift+Tab indent, Enter keeps the indent (one deeper after a colon), brackets close themselves,
   and every blank "..." is lit up; a click on one selects it, so you can just type. */
const KEY = /^(def|return|for|in|if|elif|else|while|import|from|as|and|or|not|is|None|True|False|lambda|class|with|break|continue|pass|assert|yield|try|except|raise|global|nonlocal|del)$/;
const BUILT = /^(np|einops|len|range|print|sum|min|max|abs|zip|enumerate|list|dict|set|tuple|int|float|str|sorted|any|all|map|bool|reversed)$/;
const TOKEN = /(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|f?"(?:\\.|[^"\\])*"?|f?'(?:\\.|[^'\\])*'?)|(\.\.\.)|(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|([A-Za-z_]\w*)|(\s+|[^\sA-Za-z0-9_#"']+?)/gm;
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function paint(line) {
  let prev = '';
  return line.replace(TOKEN, (all, com, str, gap, n, word) => {
    let c = '';
    if (com) c = 'com';
    else if (str) c = 'str';
    else if (gap) c = 'gap';
    else if (n) c = 'num';
    else if (word) c = KEY.test(word) ? 'key' : prev === 'def' ? 'def' : BUILT.test(word) ? 'fn' : '';
    if (word) prev = word;
    return c ? `<span class="bn-t-${c}">${esc(all)}</span>` : esc(all);
  }) || '&#8203;';
}
export const paintAll = (code) => code.replace(/\n+$/, '').split('\n').map((l) => `<div class="bn-ln">${paint(l)}</div>`).join('');

/** long comments, re-laid to fit n characters: a comment beside code moves above it, a long one wraps */
export function fit(code, n) {
  const wrap = (pad, words) => {
    const out = [];
    for (const part of words.split(/\s{2,}/)) {
      let now = '';
      for (const w of part.split(' ')) {
        if (now && pad.length + 2 + now.length + 1 + w.length > n) { out.push(now); now = w; } else now = now ? `${now} ${w}` : w;
      }
      if (now) out.push(now);
    }
    return out.map((t) => `${pad}# ${t}`);
  };
  return code.replace(/\n+$/, '').split('\n').flatMap((l) => {
    const m = l.length > n && l.match(/^(\s*)((?:[^#"']|"[^"]*"|'[^']*')*?)\s*#\s?(.*)$/);
    if (!m) return [l];
    return m[2] ? [...wrap(m[1], m[3]), m[1] + m[2]] : wrap(m[1], m[3]);
  }).join('\n');
}

export function makeEditor(host, { value, onChange, onRun, label }) {
  host.innerHTML = '<div class="bn-ed"><div class="bn-hl" aria-hidden="true"></div><textarea class="bn-ta" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" wrap="soft"></textarea></div>';
  const ta = host.querySelector('textarea');
  const hl = host.querySelector('.bn-hl');
  ta.setAttribute('aria-label', label);
  ta.value = value;
  let mark = 0;
  let loose = false;       // after Escape, Tab leaves the editor

  const show = () => {
    hl.innerHTML = ta.value.split('\n').map((l, i) => `<div class="bn-ln${i + 1 === mark ? ' is-mark' : ''}">${paint(l)}</div>`).join('');
  };
  const put = (text, from = ta.selectionStart, to = ta.selectionEnd) => {
    ta.focus();
    ta.setSelectionRange(from, to);
    let ok = false;
    try { ok = document.execCommand(text ? 'insertText' : 'delete', false, text); } catch { ok = false; }
    if (!ok) { ta.setRangeText(text, from, to, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
  };
  const lineStart = (p) => ta.value.lastIndexOf('\n', p - 1) + 1;

  function indent(back) {
    const a = ta.selectionStart;
    const b = ta.selectionEnd;
    const s0 = lineStart(a);
    if (a === b && !back) { put(' '.repeat(4 - ((a - s0) % 4))); return; }
    const endAt = b > a && ta.value[b - 1] === '\n' ? b - 1 : b;
    const e0 = ta.value.indexOf('\n', endAt) < 0 ? ta.value.length : ta.value.indexOf('\n', endAt);
    const old = ta.value.slice(s0, e0);
    const next = old.split('\n').map((l) => (back ? l.replace(/^ {1,4}/, '') : l && `    ${l}`)).join('\n');
    if (next === old) return;
    put(next, s0, e0);
    if (a === b) { const p = Math.max(s0, a - (old.length - next.length)); ta.setSelectionRange(p, p); } else ta.setSelectionRange(s0, s0 + next.length);
  }

  ta.addEventListener('keydown', (e) => {
    const a = ta.selectionStart;
    const b = ta.selectionEnd;
    if (e.isComposing) return;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onRun(); return; }
    if (e.key === 'Escape') { loose = true; return; }
    if (e.key === 'Tab') {
      if (loose) { loose = false; return; }
      e.preventDefault();
      indent(e.shiftKey);
      return;
    }
    loose = false;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      const before = ta.value.slice(lineStart(a), a);
      let pad = before.match(/^ */)[0];
      if (/:\s*(#.*)?$/.test(before)) pad += '    ';
      else if (/^\s*(return|break|continue|pass)\b/.test(before)) pad = pad.slice(4);
      put(`\n${pad}`);
      return;
    }
    if (e.key === 'Backspace' && a === b) {
      const before = ta.value.slice(lineStart(a), a);
      if (before && /^ +$/.test(before)) { e.preventDefault(); put('', a - (((before.length - 1) % 4) + 1), a); return; }
      if (/^(\(\)|\[\]|\{\})$/.test(ta.value.slice(a - 1, a + 1))) { e.preventDefault(); put('', a - 1, a + 1); }
      return;
    }
    const pair = { '(': ')', '[': ']', '{': '}' }[e.key];
    if (pair && (a !== b || /^[\s)\]},:]?$/.test(ta.value.slice(b, b + 1)))) {
      e.preventDefault();
      const inside = ta.value.slice(a, b);
      put(e.key + inside + pair);
      ta.setSelectionRange(a + 1, a + 1 + inside.length);
      return;
    }
    if (/^[)\]}]$/.test(e.key) && a === b && ta.value[a] === e.key) { e.preventDefault(); ta.setSelectionRange(a + 1, a + 1); }
  });
  ta.addEventListener('input', () => { mark = 0; show(); onChange(ta.value); });
  ta.addEventListener('click', () => {
    if (ta.selectionStart !== ta.selectionEnd) return;
    const p = ta.selectionStart;
    for (const m of ta.value.matchAll(/\.\.\./g)) if (p >= m.index && p <= m.index + 3) ta.setSelectionRange(m.index, m.index + 3);
  });
  show();

  return {
    el: ta,
    get: () => ta.value,
    set(v) { ta.focus(); put(v, 0, ta.value.length); show(); },
    mark(n) { mark = n || 0; show(); },
    blank() { const i = ta.value.indexOf('...'); if (i >= 0) { ta.focus({ preventScroll: true }); ta.setSelectionRange(i, i + 3); } return i >= 0; },
    type(t) {
      const a = ta.selectionStart;
      if (t === 'tab') { indent(false); return; }
      if (t === '()' || t === '[]') { const mid = ta.value.slice(a, ta.selectionEnd); put(t[0] + mid + t[1]); ta.setSelectionRange(a + 1, a + 1 + mid.length); return; }
      put(t);
    },
  };
}
