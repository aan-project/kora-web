// Rule guards: the names of buttons (BN-01; owner decision 2026-11-02). Ids: docs/design-system/rules-register.md.
// A failing test here means a rule is broken: do not weaken it.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import en from '../../../src/i18n/en.json';
import id from '../../../src/i18n/id.json';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = d + '/' + f; return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []; });
const files = walk('src');
const keys = new Set<string>();
for (const f of files) {
  const s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/<(?:Button|LinkButton)\b[^>]*?\blabel=\{t\('([^']+)'\)\}/g)) keys.add(m[1]!);
  for (const m of s.matchAll(/label=\{t\([^'"]*\?\s*'([^']+)'\s*:\s*'([^']+)'/g)) { keys.add(m[1]!); keys.add(m[2]!); }
}
const E = en as Record<string, string>, I = id as Record<string, string>;
// names of the product, not words of the sentence: a feature, a module, a proper noun
const NAMED = new Set(['Data', 'Integration', 'Integrasi', '&', 'Signal', 'Take', 'Action', 'Kora', 'Tindakan', 'Ambil', 'Home', 'Aktivitas', 'Activities', 'Activity', 'Anda?', 'Beranda', 'Cashdoor']);

describe('button names [BN-01]', () => {
  it('[BN-01] sentence case: no capital letter after the first word of a button label, in English and in Indonesian (except the names of the product)', () => {
    const bad: string[] = [];
    for (const k of keys) for (const [lang, d] of [['en', E], ['id', I]] as const) {
      const v = d[k]; if (!v) continue;
      const caps = v.split(' ').slice(1).filter((x) => /^[A-Z]/.test(x) && x !== x.toUpperCase() && !NAMED.has(x));
      if (caps.length) bad.push(`${lang} ${k}: ${v}`);
    }
    expect(bad).toEqual([]);
  });
  it('[BN-01] one action, one name: the rule detail says Revise on the Proposal tab and in the lifecycle panel (not Resubmit); View opportunity, View activity and View all reminders are written the same way everywhere', () => {
    const detail = readFileSync('src/features/rules/RuleDetailView.tsx', 'utf8'); expect(detail).not.toContain("'sr.resubmit'"); expect(detail).toContain("t('sr.revise')");
    expect(readFileSync('src/domain/rules/workflow.ts', 'utf8')).toContain("'sr.revise'");
    expect(E['sr.revise']).toBe('Revise');
    expect([E['out.viewOpp'], E['ov.viewOpp']]).toEqual(['View opportunity', 'View opportunity']); expect([E['take.view'], E['od.viewAct']]).toEqual(['View task', 'View task']);   // AS-05 (2026-12-01): the scheduled action of the RM is a Task
    expect([E['cal.view'], E['rem.all'], E['hero.cta']]).toEqual(['View tasks', 'View all reminders', 'View my opportunities']);
  });
});
