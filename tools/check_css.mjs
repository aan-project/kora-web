// CSS safety check (rule PR-01, owner decision 2026-10-24): reads every src/design-system/styles/*.css with postcss.
// FAILS (exit 1) on: (a) a comment between a selector and its `{` or inside a selector list (the 1.76 bug: `.rdc.on /* ... */ .sgc{`), (b) an empty rule, (d) unbalanced braces / comment / parse error.
// WARNS (never fails): (c) contradicting duplicate declarations of one selector in a file without a comment between the rules, (e) a class that no source file uses (allowlist: tools/css_unused_allowlist.json).
// Usage: node tools/check_css.mjs [--warnings]      Exported: checkCss() for tests/unit/cssSafety.test.ts.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import postcss from 'postcss';

const ROOT = process.cwd(), DIR = join(ROOT, 'src/design-system/styles');
const files = () => readdirSync(DIR).filter((f) => f.endsWith('.css')).sort();
const walk = (d, out = []) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, out); else if (/\.(tsx?|html)$/.test(p)) out.push(p); } return out; };
const stripCommentsAndStrings = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');

/** Lint one stylesheet text. errors = a, b, d; regressions = empty at-rule blocks (known leftovers listed in the register, not failing the run). */
export function lintCssText(rel, src) {
  const errors = [], regressions = [];
  const bare = stripCommentsAndStrings(src), open = (bare.match(/\{/g) || []).length, close = (bare.match(/\}/g) || []).length;
  if (open !== close) errors.push({ file: rel, line: 1, rule: 'd', msg: `unbalanced braces: ${open} "{" and ${close} "}"` });
  if ((src.match(/\/\*/g) || []).length !== (src.match(/\*\//g) || []).length) errors.push({ file: rel, line: 1, rule: 'd', msg: 'unbalanced comment markers' });
  let root = null;
  try { root = postcss.parse(src, { from: rel }); } catch (e) { errors.push({ file: rel, line: e.line || 1, rule: 'd', msg: 'parse error: ' + e.reason }); return { errors, regressions, root }; }
  root.walkRules((r) => {
    const line = r.source?.start?.line ?? 1, raw = r.raws.selector?.raw ?? r.selector;
    if (/\/\*/.test(raw)) errors.push({ file: rel, line, rule: 'a', msg: `comment inside a selector: ${JSON.stringify(raw.slice(0, 100))}` });
    if (!r.nodes || r.nodes.length === 0) errors.push({ file: rel, line, rule: 'b', msg: `empty rule: ${r.selector.slice(0, 80)}` });
    if (!r.selector.trim()) errors.push({ file: rel, line, rule: 'b', msg: 'rule without selector' });
  });
  root.walkAtRules((r) => { if (r.nodes && r.nodes.length === 0 && !/keyframes|font-face/.test(r.name)) regressions.push({ file: rel, line: r.source?.start?.line ?? 1, rule: 'b2', msg: `empty @${r.name}(${r.params}) block` }); });
  return { errors, regressions, root };
}

export function checkCss() {
  const errors = [], warnings = [], regressions = [];
  const parsed = [];
  for (const f of files()) {
    const path = join(DIR, f), src = readFileSync(path, 'utf8'), rel = relative(ROOT, path);
    const L = lintCssText(rel, src); errors.push(...L.errors); regressions.push(...L.regressions);
    if (!L.root) continue;
    const root = L.root; parsed.push({ f, rel, root });
    // (c) contradicting duplicates in one file
    const seen = new Map();
    root.walkRules((r) => {
      let ctx = ''; for (let p = r.parent; p && p.type !== 'root'; p = p.parent) ctx += `@${p.name} ${p.params};`;
      const key = ctx + r.selector, prev = r.prev(), commented = prev && prev.type === 'comment';
      const decls = {}; r.each((d) => { if (d.type === 'decl') decls[d.prop] = d.value; });
      const old = seen.get(key);
      if (old) for (const [p, v] of Object.entries(decls)) if (old.decls[p] !== undefined && old.decls[p] !== v && !commented && !old.commented) warnings.push({ file: rel, line: r.source?.start?.line ?? 1, rule: 'c', msg: `${r.selector.slice(0, 60)}: ${p} is ${old.decls[p]} (line ${old.line}) and ${v} here, no comment` });
      seen.set(key, { decls: { ...(old?.decls || {}), ...decls }, line: r.source?.start?.line ?? 1, commented: commented || old?.commented });
    });
  }
  // (e) classes without a user
  const allow = new Set(existsSync(join(ROOT, 'tools/css_unused_allowlist.json')) ? JSON.parse(readFileSync(join(ROOT, 'tools/css_unused_allowlist.json'), 'utf8')).classes : []);
  const tokens = new Set(); let text = '';
  for (const p of [...walk(join(ROOT, 'src')), join(ROOT, 'index.html')]) if (existsSync(p)) text += readFileSync(p, 'utf8') + '\n';
  for (const t of text.split(/[^A-Za-z0-9_-]+/)) if (t) tokens.add(t);
  const prefixes = [...tokens].filter((t) => t.endsWith('-') || t.endsWith('_'));   // `s-${size}`, `i-${intent}`: a dynamic class name
  const used = (c) => tokens.has(c) || prefixes.some((p) => c.startsWith(p));
  const unused = new Map();
  for (const { rel, root } of parsed) root.walkRules((r) => { if (r.parent?.type === 'atrule' && /keyframes/.test(r.parent.name)) return; for (const m of r.selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) { const c = m[1]; if (!used(c) && !allow.has(c) && !unused.has(c)) unused.set(c, `${rel}:${r.source?.start?.line ?? 1}`); } });
  for (const [c, at] of unused) warnings.push({ file: at.split(':')[0], line: +at.split(':')[1], rule: 'e', msg: `class .${c} is not used in any source file` });
  return { errors, warnings, regressions, files: files().length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { errors, warnings, regressions, files: n } = checkCss(), show = process.argv.includes('--warnings');
  for (const e of errors) console.error(`ERROR (${e.rule}) ${e.file}:${e.line} ${e.msg}`);
  const by = (r) => warnings.filter((w) => w.rule === r);
  for (const r of regressions) console.warn(`REGRESSION (${r.rule}) ${r.file}:${r.line} ${r.msg} (listed in the register, section Regresi)`);
  console.log(`check:css  ${n} files, ${errors.length} errors, ${regressions.length} known regressions, warnings: ${by('c').length} contradicting duplicates (c), ${by('e').length} unused classes (e)`);
  if (show) for (const w of warnings) console.log(`warn (${w.rule}) ${w.file}:${w.line} ${w.msg}`);
  process.exit(errors.length ? 1 : 0);
}
