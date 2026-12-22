/* app/build.js: the Build place. The list, or one exercise on the bench. */
import { el } from './ui.js';
export async function mount(view, { L, st, go, arg }) {
  const { mountBench, mountBenchList } = await import('./bench/bench.js'), host = el('div.bench-host'); view.append(host);
  if (!arg || /^w\d+$/.test(arg)) {
    const m = await mountBenchList(host, { line: L, done: new Set(Object.keys(st.state().built)), open: (id) => go('#build/' + id), week: arg ? +arg.slice(1) : undefined });
    if (arg) host.querySelector(`[data-week="${arg.slice(1)}"]`)?.scrollIntoView();
    return { destroy: m.destroy };
  }
  const m = await mountBench(host, { id: arg, tier: st.tier(), onDone: () => st.builtIt(arg), onBack: () => go('#build'), onIdea: (id) => go('#idea/' + id), open: (id) => go('#build/' + id) });
  return { destroy: m.destroy, setTier: m.setTier, keepDigits: false };
}
