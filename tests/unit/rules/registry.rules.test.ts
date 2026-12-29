// Rule guards RG-01 to RG-04 (owner request 2026-11-14): every rule is recorded, conflicts reach the owner, the skill follows the register, agent-made decisions wait for the owner.
// A failing test is a broken rule: do not weaken it.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module without types
import { findConflicts, parseRegister } from '../../../tools/rules_conflicts.mjs';

const REG = readFileSync('docs/design-system/rules-register.md', 'utf8');
const rows = parseRegister(REG) as { id: string; status: string; rule: string }[];
const section = (name: string) => { const a = REG.indexOf('## ' + name); const b = REG.indexOf('\n## ', a + 3); return REG.slice(a, b < 0 ? undefined : b); };
const row = () => (id: string, rule: string, status = 'aktif') => `| ${id} | ${rule} | src | perilaku | ${status} | t::[${id}] | 2026-11-14 |\n`;

describe('recording of rules (RG)', () => {
  it('[RG-01] CLAUDE.md orders the recording of every rule, the register has the GN and RG sections, and every GN id has a row', () => {
    const c = readFileSync('CLAUDE.md', 'utf8'); expect(c).toContain('RG-01'); expect(c).toContain('RG-02'); expect(c).toContain('rules_conflicts');
    for (const id of ['GN-01', 'GN-02', 'GN-03', 'GN-04', 'GN-05', 'GN-06', 'RG-01', 'RG-02', 'RG-03', 'RG-04']) expect(rows.map((r) => r.id), id).toContain(id);
  });
  it('[RG-02] the conflict tool finds a planted hard conflict and a planted contradiction, and the real register has no hard conflict', () => {
    const h = 'x\n' + row() ('AA-01', 'Chips are `bdg` only with `icon`.') + row() ('AA-02', 'This replaces AA-01 and uses `bdg` with `icon`.');
    expect(findConflicts(h).hard.map((x: { a: string }) => x.a)).toEqual(['AA-02']);
    const c = 'x\n' + row() ('BB-01', 'The `card` and the `panel` is 16px wide.') + row() ('BB-02', 'The `card` and the `panel` is 20px wide.');
    expect(findConflicts(c).cand.length).toBe(1);
    const p = 'x\n' + row() ('CC-01', 'A `toast` never shows the `icon` of the `intent`.') + row() ('CC-02', 'Every `toast` must show the `icon` of the `intent`.');
    expect(findConflicts(p, ['CC-02']).cand.length).toBe(1);
    expect(findConflicts(REG).hard).toEqual([]);
  });
  it('[RG-03] the skill sync procedure is written down and names the triage, the coverage check and the conflict check', () => {
    expect(existsSync('docs/design-system/skill-sync.md')).toBe(true);
    const s = readFileSync('docs/design-system/skill-sync.md', 'utf8'); for (const w of ['rules-coverage.mjs', 'triage', 'rules_conflicts.mjs', 'compare-ds.mjs', 'RG-02', 'RG-04']) expect(s, w).toContain(w);
  });
  it('[MK-01] the working rules say: a change of look is shown as a JPG mockup first, built after the owner chose', () => {
    expect(readFileSync('CLAUDE.md', 'utf8')).toContain('(rule MK-01)');
  });
  it('[RG-04] a decision the agent made by itself waits in the Konflik section until the owner confirms it; a confirmed one is active and has a test', () => {
    const k = section('Konflik'); const pending = rows.filter((r) => r.status === 'perlu keputusan owner');
    for (const r of pending) expect(k, r.id).toContain(`| ${r.id} |`);
    for (const id of ['SK-01', 'SK-02', 'SK-03']) { const r = rows.find((x) => x.id === id); expect(r?.status, id).toBe('aktif'); expect(k, id).not.toContain(`| ${id} |`); }
  });
});
