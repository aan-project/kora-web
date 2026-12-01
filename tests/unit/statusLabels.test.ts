// One name per opportunity status everywhere: the dictionary `os.*` is the only source (kanban lanes, badges, table, filters, detail, export, design page).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dictionaries } from '../../src/i18n';

const EN = dictionaries.en as Record<string, string>, ID = dictionaries.id as Record<string, string>;
const STATUSES = ['new', 'in_progress', 'completed', 'dismissed', 'expired'] as const;   // no Assigned since 2026-12-01 (OS-01)

describe('os.* is the opportunity status dictionary', () => {
  it('English', () => { expect(STATUSES.map((s) => EN['os.' + s])).toEqual(['New', 'In Progress', 'Completed', 'Dismissed', 'Expired']); });
  it('Indonesian', () => { expect(STATUSES.map((s) => ID['os.' + s])).toEqual(['Baru', 'Berjalan', 'Selesai', 'Diabaikan', 'Kedaluwarsa']); });
  it('older aliases of the same statuses say the same thing (st.new / st.done / st.progress, funnel stage pm.fs.asg)', () => {
    for (const d of [EN, ID]) {
      expect(d['st.new']).toBe(d['os.new']); expect(d['st.done']).toBe(d['os.completed']); expect(d['st.progress']).toBe(d['os.in_progress']); expect(d['os.assigned']).toBeUndefined(); expect(d['pm.fs.asg']).toBe(d === EN ? 'Started' : 'Dimulai');   // OS-01: the funnel stage that was Assigned is Started
    }
  });
  it('no other dictionary text spells the status "In progress" as a label with different capitals', () => {
    const odd = Object.entries(EN).filter(([k, v]) => /\bIn progress\b/.test(v) && !['sn.cur', 'mh.mid'].includes(k)); // sn.cur: state of a form step; mh.mid: marketing brief status group; neither is an opportunity status
    expect(odd).toEqual([]);
  });
});

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f), s = statSync(p);
    if (s.isDirectory()) { if (!p.endsWith('/i18n')) walk(p, out); } else if (/\.(ts|tsx)$/.test(f)) out.push(p);
  }
  return out;
}
describe('no opportunity status label is written into the source', () => {
  const files = walk('src');
  it('no "In progress" / "In Progress" / "Berjalan" literal outside the dictionary', () => {
    const hits = files.flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l] as const).filter(([, , l]) => /['"`>]\s*(In [Pp]rogress|Berjalan)\s*['"`<]/.test(l)).map(([f2, n]) => `${f2}:${n}`));
    expect(hits).toEqual([]);
  });
  it('no B(en, id) pair spells a status name (use t("os.<status>"))', () => {
    const re = /B\(\s*'(New|Assigned|Completed|Dismissed|Expired|In [Pp]rogress)'\s*,/;
    const hits = files.flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l] as const).filter(([, , l]) => re.test(l)).map(([f2, n]) => `${f2}:${n}`));
    expect(hits).toEqual([]);
  });
});
