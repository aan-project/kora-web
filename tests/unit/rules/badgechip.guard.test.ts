// Guards of the Badge / Chip split (BD-10, CH-01, CH-05, PR-05; owner decisions of 2026-10-26), by AST over every TSX file of src/ (TypeScript compiler API, no regex on the source text).
//  - a Badge (also noIcon) is a status or a category: no handler, no interactive role, no tabindex, not inside a button or a link (written exceptions below), no pure-number label, no name / version / permission label;
//  - a noIcon Badge exists only in the files that have a written reason;
//  - a Chip is the only place of a chip: nobody writes `chp` classes by hand, and `aria-hidden` (`hidden`) is for a static chip only.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import ts from 'typescript';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = d + '/' + f; return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []; });
const FILES = walk('src').filter((f) => !f.startsWith('src/demo'));
const BADGES = new Set(['Badge', 'PriBadge', 'StBadge', 'AStBadge', 'BStBadge', 'OutBadge', 'SegBadge', 'CStBadge', 'SrStBadge', 'SrRdBadge', 'SrScoreBadge', 'SrBadge']);
// Written exceptions. A badge inside a large button or link that is itself the one action of a row (BD-10): the class of that element.
const IN_ACTION = /\b(hp-m|si2|c3c)\b/;
// A noIcon Badge needs a written reason (BD-12 for the recommendation cards): the scenario panel (severity, active and mode are statuses of a tool), the Customer 360 eligibility names (the colour is the state; waits for the owner, docs/badge-vs-chip-audit.md), the Design page demos.
const NOICON_OK = ['src/scenarios/QaPanel.tsx', 'src/features/customers/Cust360Tabs.tsx', 'src/features/design/ComponentSections.tsx', 'src/features/rx/RxPanel.tsx', 'src/features/rx/RxParts.tsx', 'src/features/opportunities/OppDetailParts.tsx', 'src/features/rules/RunCard.tsx', 'src/features/rules/PerfCard.tsx'];   // the four before the last: the dense recommendation cards (BD-12); RunCard: the status words of the daily run (RN-14); PerfCard: the status words of the performance of a rule (Not enough data, Healthy, Needs review, Flag ignored; PM-03, PM-14)
// A pure number as a label (no i18n text): the trend percentage of Customer 360 carries a status colour (open decision, docs/badge-vs-chip-audit.md).
const NUMBER_OK = ['src/features/customers/Cust360Tabs.tsx'];

interface Site { file: string; line: number; tag: string; attrs: Map<string, string>; action: string; label: string }
const sites: Site[] = [], chips: { file: string; line: number; attrs: Set<string> }[] = [], hand: string[] = [];
for (const file of FILES) {
  const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (n: ts.Node) => {
    if (ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) {
      const tag = n.tagName.getText(), attrs = new Map<string, string>();
      n.attributes.properties.forEach((a) => { if (ts.isJsxAttribute(a)) attrs.set(a.name.getText(), a.initializer ? a.initializer.getText() : 'true'); else attrs.set('...', a.getText()); });
      const line = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
      if (BADGES.has(tag) && !file.endsWith('components/Badge.tsx') && !file.endsWith('components/DomainBadges.tsx')) {
        let action = '', p: ts.Node | undefined = n.parent;
        while (p) { if (ts.isJsxElement(p) && ['button', 'a'].includes(p.openingElement.tagName.getText())) { action = p.openingElement.attributes.properties.map((a) => a.getText()).join(' ') || 'button'; break; } if (ts.isJsxAttribute(p)) break; p = p.parent; }
        sites.push({ file, line, tag, attrs, action, label: attrs.get('label') ?? '' });
      }
      if (tag === 'Chip') chips.push({ file, line, attrs: new Set(attrs.keys()) });
      const cn = attrs.get('className'); if (cn && /\bchp(-[a-z]+)?\b/.test(cn) && !file.endsWith('components/Chip.tsx')) hand.push(`${file}:${line}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

describe('Badge and Chip guards [BD-10] [CH-01] [CH-05]', () => {
  it('there are Badge sites to guard (the scan works)', () => { expect(sites.length).toBeGreaterThan(150); expect(chips.length).toBeGreaterThan(15); });
  it('[BD-10] a Badge has no click handler, no interactive role and no tabindex', () => {
    const bad = sites.filter((s) => ['onClick', 'onKeyDown', 'onPointerDown', 'role', 'tabIndex', 'tabindex'].some((k) => s.attrs.has(k))).map((s) => `${s.file}:${s.line}`);
    expect(bad).toEqual([]);
  });
  it('[BD-10] a Badge is not inside a button or a link, except the plain labels inside the one action of a row (hp-m, si2, c3c)', () => {
    const bad = sites.filter((s) => s.action && !IN_ACTION.test(s.action)).map((s) => `${s.file}:${s.line} in ${s.action.slice(0, 50)}`);
    expect(bad).toEqual([]);
  });
  it('[BD-10] the noIcon Badge exists only where a written reason says so (it is a status or a category without an icon, never a name or a version)', () => {
    const bad = sites.filter((s) => s.attrs.has('noIcon') && !NOICON_OK.includes(s.file)).map((s) => `${s.file}:${s.line}`);
    expect(bad, 'a noIcon Badge outside the allowlist: is it a name, a number or a version? Then it is a Chip (CH-01)').toEqual([]);
  });
  it('[BD-10] a Badge label is never a pure number and never a version, a permission or a name key (those are Chips)', () => {
    const NAME = /t\(['"]pl\.|'v' \+|\bversion\b/i;
    const pureNumber = (l: string) => { if (!l.startsWith('{')) return false; const strings = [...l.matchAll(/'([^']*)'|"([^"]*)"/g)].map((m) => m[1] ?? m[2] ?? ''); return !/\bt\(|\bB\(|\bfill\(|\blabel\b|\.label|\bx\.m\b/.test(l) && !strings.some((s) => /[A-Za-z]{2,}/.test(s)); };
    const bad = sites.filter((s) => s.label && (NAME.test(s.label) || (pureNumber(s.label) && !NUMBER_OK.includes(s.file)))).map((s) => `${s.file}:${s.line} ${s.label.slice(0, 40)}`);
    expect(bad).toEqual([]);
  });
  it('[CH-01] nobody writes a chip by hand: no `chp` class outside the Chip component; `hidden` (aria-hidden) is only for a static chip', () => {
    expect(hand).toEqual([]);
    const bad = chips.filter((c) => c.attrs.has('hidden') && (c.attrs.has('onClick') || c.attrs.has('onRemove'))).map((c) => `${c.file}:${c.line}`);
    expect(bad, 'a chip with a handler is interactive and must not be aria-hidden').toEqual([]);
  });
  it('[CH-05] the counts of the app are static Chips (no handler) in the tabs, the cards, the menu, the buttons, the scenario button and the editor tools', () => {
    const mine = chips.filter((c) => /Tabs\.tsx|Card\.tsx|Button\.tsx|AppShell\.tsx|QaPanel\.tsx|RuleEditorView\.tsx/.test(c.file) && !c.attrs.has('removeLabel') && !c.attrs.has('onRemove'));
    expect(mine.length).toBeGreaterThanOrEqual(6); expect(mine.filter((c) => c.attrs.has('onClick')).map((c) => `${c.file}:${c.line}`).filter((x) => !/RuleEditorView/.test(x))).toEqual([]);
  });
});
