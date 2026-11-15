// Grid 4px scanner shared by tools/audit_grid4.mjs and tests/unit/grid4.test.ts (rule LY-01).
// Reads every CSS file (postcss) and every .ts/.tsx file (TypeScript compiler API for style objects, string scan for style="..." markup) and classifies each px value on a
// size / spacing / line-height property: unchanged (already a multiple of 4), changed (nearest multiple of 4, a tie rounds UP) or excluded (with the reason).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import postcss from 'postcss';
import ts from 'typescript';

export const ROOT = process.cwd(); // run from the repository root (npm scripts, vitest)
export const FS_REGULAR = { 'fs-xs': 11, 'fs-sm': 13, 'fs-md': 14, 'fs-lg': 16, 'fs-h-sm': 16, 'fs-h-md': 20, 'fs-h-lg': 24, 'fs-h-xl': 28 };
// line-height tokens (px, multiples of 4), one per font-size token; the value is the unitless ratio the code used, rounded to the grid.
export const LH_TOKENS = { 'fs-xs': 16, 'fs-sm': 20, 'fs-md': 20, 'fs-lg': 24, 'fs-h-sm': 24, 'fs-h-md': 24, 'fs-h-lg': 28, 'fs-h-xl': 32 };

const SCOPE = /^(width|height|min-width|max-width|min-height|max-height|block-size|inline-size|padding(-(top|right|bottom|left|block|inline)(-(start|end))?)?|margin(-(top|right|bottom|left|block|inline)(-(start|end))?)?|gap|row-gap|column-gap|grid-gap|top|right|bottom|left|inset(-(block|inline))?|line-height|flex-basis|flex|grid-template-columns|grid-template-rows|grid-auto-columns|grid-auto-rows|scroll-margin(-\w+)?|scroll-padding(-\w+)?)$/;
const CUSTOM_SKIP = /color|shadow|ring|radius|font|^--fs-|^--r-|^--lh-|border|stroke|opacity|z-/;
const SIZE_PROP = /^(width|height|min-width|max-width|min-height|max-height|block-size|inline-size)$/;
export const inScope = (prop) => (prop.startsWith('--') ? !CUSTOM_SKIP.test(prop) : SCOPE.test(prop));

const EXCLUDED_SELECTOR = [
  [/mascot|illustr|\.mc\b|\.lgs-art|\.lg-art/, 'illustration / mascot dimension'],
  [/apexcharts|\.dt-|dataTable|\.dataTables/, 'third-party intrinsic size (ApexCharts / DataTables)'],
];

export const round4 = (n) => { const a = Math.abs(n); return Math.sign(n) * Math.floor(a / 4 + 0.5) * 4; };
const fmt = (n) => String(+n.toFixed(3));

// Rounds the px numbers of one declaration value. Returns { value, changes: [[old, new, excludedReason?]] }.
export function roundValue(prop, value) {
  const changes = [];
  const out = value.replace(/(-?\d*\.?\d+)px\b/g, (m, num) => {
    const n = parseFloat(num), a = Math.abs(n);
    if (a === 0 || a % 4 === 0) return m;
    if (a < 2) { changes.push([m, m, 'hairline (under 2px, a border-width / divider)']); return m; }
    if (a === 2 && SIZE_PROP.test(prop)) { changes.push([m, m, '2px line (indicator / hairline)']); return m; }
    const r = round4(n); changes.push([m, `${fmt(r)}px`]); return `${fmt(r)}px`;
  });
  return { value: out, changes };
}

// Unitless line-height: px from the font size of the same rule (var(--fs-x) at the regular scale, a px literal, else the body size md), on the grid, as a token when it equals one.
export function lineHeightFor(ratio, fontSize) {
  let fsPx = 14, tok = 'fs-md';
  const v = /var\(--(fs-[\w-]+)[,)]/.exec(fontSize || '');
  if (v && FS_REGULAR[v[1]]) { tok = v[1]; fsPx = FS_REGULAR[v[1]]; }
  else if (fontSize && /^[\d.]+px$/.test(fontSize.trim())) { fsPx = parseFloat(fontSize); tok = null; }
  const px = round4(ratio * fsPx);
  const name = tok && LH_TOKENS[tok] === px ? `var(--${tok.replace('fs-', 'lh-')})` : `${px}px`;
  return { px, value: name, raw: ratio * fsPx };
}

export function walk(dir, exts, out = []) {
  for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p, exts, out); else if (exts.some((e) => p.endsWith(e))) out.push(p); }
  return out;
}

const kebab = (s) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

// ---- CSS ---------------------------------------------------------------------------------------------------------------------------------------------------------
export function scanCss(file, src = readFileSync(file, 'utf8'), apply = false) {
  const root = postcss.parse(src, { from: file }), rows = [];
  root.walkDecls((d) => {
    if (!inScope(d.prop)) return;
    let inKeyframes = false; for (let p = d.parent; p; p = p.parent) if (p.type === 'atrule' && /keyframes$/i.test(p.name)) inKeyframes = true;
    const selector = d.parent.type === 'rule' ? d.parent.selector : `@${d.parent.name || 'root'}`;
    const where = { file: relative(ROOT, file), line: d.source.start.line, col: d.source.start.column, selector, prop: d.prop, old: d.value };
    if (inKeyframes) { if (/\d(\.\d+)?px/.test(d.value)) rows.push({ ...where, kind: 'excluded', reason: 'animation keyframes', neu: d.value }); return; }
    if (d.prop === 'line-height' && /^[\d.]+$/.test(d.value.trim())) {
      let fsv = ''; d.parent.walkDecls?.('font-size', (x) => { fsv = x.value; });
      const lh = lineHeightFor(parseFloat(d.value), fsv);
      rows.push({ ...where, kind: 'changed', neu: lh.value, unitless: true, px: lh.px, raw: lh.raw, fontSize: fsv || '(inherited, body)' });
      if (apply) d.value = lh.value; return;
    }
    const { value, changes } = roundValue(d.prop, d.value);
    if (!changes.length) return;
    const ex = EXCLUDED_SELECTOR.find(([re]) => re.test(selector));
    const hair = changes.filter((c) => c[2]), real = changes.filter((c) => !c[2]);
    if (ex && real.length) { rows.push({ ...where, kind: 'excluded', reason: ex[1], neu: d.value }); return; }
    if (real.length) { rows.push({ ...where, kind: 'changed', neu: value, changes: real }); if (apply) d.value = value; }
    if (hair.length) rows.push({ ...where, kind: 'excluded', reason: hair[0][2], neu: d.value });
  });
  return { rows, out: root.toString() };
}

// ---- TS / TSX ----------------------------------------------------------------------------------------------------------------------------------------------------
function styleContext(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isJsxAttribute(p) && p.name.getText() === 'style') return 'style';
    if (ts.isVariableDeclaration(p) && p.type && /CSSProperties/.test(p.type.getText())) return 'style';
    if (ts.isPropertyAssignment(p) && /^(style|sx|css)$/i.test(p.name.getText())) return 'style';
    if (ts.isFunctionLike(p) && p.type && /CSSProperties/.test(p.type.getText())) return 'style';
    if (ts.isAsExpression(p) && /CSSProperties/.test(p.type.getText())) return 'style';
    if (ts.isSatisfiesExpression?.(p) && /CSSProperties/.test(p.type.getText())) return 'style';
  }
  return null;
}

export function scanTs(file, src = readFileSync(file, 'utf8')) {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const rows = [], edits = [], rel = relative(ROOT, file);
  const pos = (n) => { const { line, character } = sf.getLineAndCharacterOfPosition(n.getStart()); return { line: line + 1, col: character + 1 }; };
  const push = (node, selector, prop, oldV, res, start, end, numeric = false) => {
    const { value, changes } = res, real = changes.filter((c) => !c[2]), hair = changes.filter((c) => c[2]);
    const w = { file: rel, ...pos(node), selector, prop, old: oldV };
    if (real.length) { rows.push({ ...w, kind: 'changed', neu: value, changes: real }); edits.push([start, end, numeric ? String(parseFloat(value)) : value]); }
    if (hair.length) rows.push({ ...w, kind: 'excluded', reason: hair[0][2], neu: oldV });
  };
  const visit = (n) => {
    // 1) style objects: { padding: 12, gap: '6px 10px' }
    if (ts.isPropertyAssignment(n) && (ts.isIdentifier(n.name) || ts.isStringLiteral(n.name)) && styleContext(n)) {
      const key = n.name.text, prop = key.startsWith('--') ? key : kebab(key), init = n.initializer;
      if (inScope(prop)) {
        const sel = `style.${key}`;
        if (ts.isNumericLiteral(init) && prop !== 'line-height' && prop !== 'flex') push(n, sel, prop, init.text, roundValue(prop, init.text + 'px'), init.getStart(), init.getEnd(), true);
        else if (ts.isPrefixUnaryExpression(init) && ts.isNumericLiteral(init.operand) && prop !== 'line-height' && prop !== 'flex') { const t = init.getText(); push(n, sel, prop, t, roundValue(prop, t + 'px'), init.getStart(), init.getEnd(), true); }
        else if (ts.isNumericLiteral(init) && prop === 'line-height' && +init.text > 0 && +init.text < 5) { const lh = lineHeightFor(+init.text, ''); rows.push({ file: rel, ...pos(n), selector: sel, prop, old: init.text, kind: 'changed', neu: lh.value, unitless: true, px: lh.px, raw: lh.raw, fontSize: '(inherited)' }); edits.push([init.getStart(), init.getEnd(), `'${lh.value}'`]); }
        else if (ts.isStringLiteralLike(init)) { const r = roundValue(prop, init.text); if (r.changes.length) push(n, sel, prop, init.text, r, init.getStart() + 1, init.getEnd() - 1); }
        else if (ts.isTemplateExpression(init) || ts.isNoSubstitutionTemplateLiteral(init)) {
          const parts = ts.isNoSubstitutionTemplateLiteral(init) ? [init] : [init.head, ...init.templateSpans.map((s) => s.literal)];
          for (const p of parts) { const r = roundValue(prop, p.text); if (r.changes.length) push(n, sel, prop, p.text, r, p.getStart() + 1, p.getEnd() - (ts.isTemplateHead(p) || ts.isTemplateMiddle(p) ? 2 : 1)); }
        }
      }
    }
    // 2) markup strings with style="a:b;c:d" (Design page examples, HTML in strings, SVG)
    if (ts.isStringLiteralLike(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      const text = n.getText(), base = n.getStart();
      if (text.includes('style=')) {
        const re = /style=(\\?)(["'])([^"'`]*?)\1\2/g; let m;
        while ((m = re.exec(text))) {
          const body = m[3]; if (!/px/.test(body)) continue;
          let r; try { r = postcss.parse(`x{${body.replace(/\$\{[^}]*\}/g, '0')}}`); } catch { continue; }
          if (body.includes('${')) continue;
          const startOfBody = base + m.index + m[0].indexOf(m[3], 6); let nb = body;
          r.first.each((d) => {
            if (d.type !== 'decl' || !inScope(d.prop)) return;
            const res = d.prop === 'line-height' && /^[\d.]+$/.test(d.value) ? { value: lineHeightFor(parseFloat(d.value), '').value, changes: [[d.value, 'tok']] } : roundValue(d.prop, d.value);
            if (!res.changes.length) return; const real = res.changes.filter((c) => !c[2]), hair = res.changes.filter((c) => c[2]);
            const w = { file: rel, ...pos(n), selector: 'markup style=""', prop: d.prop, old: d.value };
            if (real.length) { rows.push({ ...w, kind: 'changed', neu: res.value, changes: real }); d.value = res.value; }
            if (hair.length) rows.push({ ...w, kind: 'excluded', reason: hair[0][2], neu: d.value });
          });
          nb = r.first.toString().replace(/^x\{/, '').replace(/\}$/, ''); if (nb !== body) edits.push([startOfBody, startOfBody + body.length, nb]);
        }
      }
    }
    // 3) a string that is itself a declaration list: sty('gap:6px;align-items:center'), 'padding:10px 14px'
    if (ts.isStringLiteral(n) && n.text.length < 600 && /px/.test(n.text) && /:/.test(n.text) && !/[<>{}]/.test(n.text) && !ts.isImportDeclaration(n.parent)) {
      let r = null; try { r = postcss.parse(`x{${n.text}}`); } catch { r = null; }
      if (r && r.first.nodes.length && r.first.nodes.every((d) => d.type === 'decl')) {
        r.first.each((d) => {
          if (!inScope(d.prop)) return;
          const res = d.prop === 'line-height' && /^[\d.]+$/.test(d.value) ? { value: lineHeightFor(parseFloat(d.value), '').value, changes: [[d.value, 'tok']] } : roundValue(d.prop, d.value);
          if (!res.changes.length) return; const real = res.changes.filter((c) => !c[2]), hair = res.changes.filter((c) => c[2]);
          const w = { file: rel, ...pos(n), selector: 'css string', prop: d.prop, old: d.value };
          if (real.length) { rows.push({ ...w, kind: 'changed', neu: res.value, changes: real }); d.value = res.value; }
          if (hair.length) rows.push({ ...w, kind: 'excluded', reason: hair[0][2], neu: d.value });
        });
        const nb = r.first.toString().replace(/^x\{/, '').replace(/\}$/, '');
        if (nb !== n.text) edits.push([n.getStart() + 1, n.getEnd() - 1, nb]);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  let out = src; for (const [s, e, v] of [...edits].sort((a, b) => b[0] - a[0])) out = out.slice(0, s) + v + out.slice(e);
  return { rows, out };
}

export function scanAll({ apply = false } = {}) {
  const rows = [], writes = [];
  for (const f of walk(join(ROOT, 'src'), ['.css'])) { const r = scanCss(f, undefined, apply); rows.push(...r.rows); if (apply) writes.push([f, r.out]); }
  for (const f of walk(join(ROOT, 'src'), ['.ts', '.tsx'])) { const r = scanTs(f); rows.push(...r.rows); if (apply && r.out !== readFileSync(f, 'utf8')) writes.push([f, r.out]); }
  return { rows, writes };
}
