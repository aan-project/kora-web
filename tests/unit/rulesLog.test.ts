// The generator of the Rules log and the mappings of its columns (rules RLG-05 to RLG-08: agent decisions waiting for the owner; this file keeps the mechanics honest).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module without types
import { audienceOf, buildRows, firstSentence, generate, requestedBy, statusOf } from '../../tools/gen_rules_log.mjs';
import { RULES_LOG } from '../../src/features/design/rulesLogData';

const md = readFileSync('docs/design-system/rules-register.md', 'utf8'), names = JSON.parse(readFileSync('tools/rules_prefix_names.json', 'utf8')), aud = JSON.parse(readFileSync('docs/design-system/rules-audience.json', 'utf8'));
const ids = md.split('\n').filter((l) => /^\| [A-Z]{2,4}-\d{2}[a-z]? \|/.test(l) && l.split('|').length - 2 === 7).map((l) => l.split('|')[1]!.trim());

describe('Rules log data', () => {
  it('[RLG-08] the generated file equals the output of the tool (run `npm run docs:ds`), has one row per rule of the register and leaves the regression rows out', () => {
    expect(readFileSync('src/features/design/rulesLog.generated.json', 'utf8')).toBe(generate());
    expect(RULES_LOG.length).toBe(ids.length); expect(new Set(RULES_LOG.map((r) => r.id)).size).toBe(ids.length);
    expect(RULES_LOG.some((r) => /LG-04c|UN-01r/.test(r.id))).toBe(false);
    for (const r of RULES_LOG) { expect(['active', 'replaced', 'pending']).toContain(r.st); expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(r.desc.length).toBeGreaterThan(5); expect(r.ds || r.sk).toBe(true); }
    const sorted = [...RULES_LOG].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? -1 : 1)); expect(RULES_LOG.map((r) => r.id)).toEqual(sorted.map((r) => r.id));
  });
  it('[RLG-06] every prefix of the register has an object name in both languages', () => {
    for (const p of new Set(ids.map((i) => i.split('-')[0]!))) { expect(names.prefixes[p], p).toBeTruthy(); expect(names.prefixes[p]).toHaveLength(2); }
    for (const [id, n] of Object.entries(names.ids)) { expect(ids, id).toContain(id); expect(n).toHaveLength(2); }
    expect(RULES_LOG.find((r) => r.id === 'SB-35')!.en).toBe('Sidebar'); expect(RULES_LOG.find((r) => r.id === 'GN-03')!.en).toBe('Badge tooltip');
  });
  it('[RLG-05] Requested by: an agent decision is System, everything else is Owner', () => {
    expect(requestedBy('decision made by the agent 2026-11-13, confirmed by the owner 2026-11-14')).toBe('system'); expect(requestedBy('keputusan agen 2026-11-14')).toBe('system');
    for (const s of ['keputusan owner 2026-11-14', 'prototipe changelog 1.34', 'chat owner (scroll-spy)', 'principles "Surfaces"', 'owner request']) expect(requestedBy(s), s).toBe('owner');
    expect(RULES_LOG.find((r) => r.id === 'SK-04')!.by).toBe('system'); expect(RULES_LOG.find((r) => r.id === 'SK-01')!.by).toBe('system'); expect(RULES_LOG.find((r) => r.id === 'DL-01')!.by).toBe('owner');
  });
  it('[RLG-07] For: the default of the prefix, the exception by id, Skill only for SK', () => {
    expect(audienceOf('XR-01', aud)).toEqual({ ds: true, skill: false }); expect(audienceOf('GN-01', aud)).toEqual({ ds: true, skill: true }); expect(audienceOf('SK-04', aud)).toEqual({ ds: false, skill: true });
    expect(audienceOf('RG-03', aud)).toEqual({ ds: false, skill: true });
  });
  it('the status words and the first sentence', () => {
    expect(statusOf('aktif')).toBe('active'); expect(statusOf('digantikan oleh DS-19 (x)')).toBe('replaced'); expect(statusOf('perlu keputusan owner')).toBe('pending'); expect(statusOf('?')).toBeNull();
    expect(firstSentence('Cards have `radius` 8px. The next one.')).toBe('Cards have radius 8px.'); expect(firstSentence('x'.repeat(300), 50).length).toBeLessThanOrEqual(50);
    expect(() => buildRows('| ZZ-01 | rule | s | k | aktif | t | 2026-01-01 |', names, aud)).toThrow(/no object name/);
  });
});
