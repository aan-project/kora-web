// Removes the selectors that contain a class nobody uses (rule PR-03, owner decision 2026-10-25): postcss parse, drop the selectors, drop the rules that become empty, serialize. Never a text search-and-replace.
// Usage: node tools/prune_css.mjs <class> [<class> ...]     (prints what it removed; run `npm run check:css` afterwards)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import postcss from 'postcss';
const dead = new Set(process.argv.slice(2).map((c) => c.replace(/^\./, '')));
const dir = 'src/design-system/styles/';
const has = (sel) => { const cls = [...sel.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]); return cls.some((c) => dead.has(c)); };
let removed = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith('.css'))) {
  const src = readFileSync(dir + f, 'utf8'), root = postcss.parse(src, { from: f }); let n = 0;
  root.walkRules((r) => {
    const keep = r.selectors.filter((s) => !has(s)); if (keep.length === r.selectors.length) return;
    n += r.selectors.length - keep.length; if (keep.length) r.selector = keep.join(','); else r.remove();
  });
  root.walkAtRules((a) => { if (a.nodes && a.nodes.length === 0 && !/keyframes|font-face/.test(a.name)) { a.remove(); } });
  if (n) { writeFileSync(dir + f, root.toString()); console.log(`${f}: ${n} selector(s) removed`); removed += n; }
}
console.log('removed', removed);
