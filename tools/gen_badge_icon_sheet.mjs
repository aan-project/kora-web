// Generates docs/badge-icon-sheet.html: every badge value of docs/badge-icon-map.json drawn with the real badge CSS and the real tokens, in light and in dark, grouped by value group,
// so that the owner can judge the icons at badge size (rule BD-03). Usage: node --experimental-strip-types tools/gen_badge_icon_sheet.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { buildTokens } from '../src/design-system/tokens/buildTokens.ts';

const map = JSON.parse(readFileSync('docs/badge-icon-map.json', 'utf8'));
const files = JSON.parse(readFileSync('baseline/golden/css-source.json', 'utf8')).files;
const appCss = files.map((f) => readFileSync('src/design-system/styles/' + f, 'utf8')).join('\n');
const full = buildTokens(), intentClasses = full.slice(full.indexOf('.i-brand{'));   // the `.i-<intent>` classes that set --int-sub / --int-fg exist only in the root build
const tokens = buildTokens(undefined, '.sheet') + intentClasses;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const badge = (v, d) => v.icon === '-'
  ? `<span class="bdg t-soft i-${v.intent} bdg-u bdg-ni"><span class="bdg-t">${esc(v.label)}</span></span>`
  : `<span class="bdg t-soft i-${v.intent} bdg-u"><span class="material-icons-outlined ic" data-ic="${v.icon}" aria-hidden="true"></span><span class="bdg-t">${esc(v.label)}</span></span>`;
const rows = (mode) => map.domains.map((d) => `<section><h3>${esc(d.title)}</h3><table>${d.values.map((v) => `<tr><td class="c">${esc(v.value)}</td><td>${badge(v, d)}</td><td class="c">${v.intent}</td><td class="c">${v.icon === '-' ? 'noIcon' : v.icon}</td></tr>`).join('')}</table></section>`).join('');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Badge icon sheet</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Icons+Outlined&family=Material+Icons">
<style>${tokens}
${appCss}
body{margin:0;font-family:'Figtree',system-ui,sans-serif}.wrap{display:grid;grid-template-columns:1fr 1fr}.sheet{padding:24px;background:var(--color-background-neutral-page);color:var(--color-text-primary);min-height:100vh}
.sheet h2{margin:0 0 16px;font-size:20px}.sheet h3{margin:24px 0 8px;font-size:14px;font-weight:600}.sheet table{border-collapse:collapse;width:100%}.sheet td{padding:4px 8px;border-bottom:1px solid var(--color-border-neutral-subtle);font-size:12px}.sheet td.c{color:var(--color-text-secondary);font-family:ui-monospace,monospace}
</style></head><body><div class="wrap"><div class="sheet" data-theme="light"><h2>Light</h2>${rows('light')}</div><div class="sheet" data-theme="dark"><h2>Dark</h2>${rows('dark')}</div></div></body></html>`;
writeFileSync('docs/badge-icon-sheet.html', html);
console.log('written docs/badge-icon-sheet.html', html.length, 'chars,', map.domains.reduce((n, d) => n + d.values.length, 0), 'values');
