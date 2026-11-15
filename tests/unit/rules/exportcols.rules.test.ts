// Rule guards: the Export drawer and its Choose columns drawer (EX-02, EX-03; owner decision 2026-11-08). A failing test here means a rule is broken: do not weaken it.
import { beforeEach, describe, expect, it } from 'vitest';
import { EXP_ESSENTIAL, EXP_GROUPS, colGroups, colPreset, loadLastCols, saveLastCols } from '../../../src/domain/export/columns';

const KEYS = {
  opps: ['id', 'cid', 'cname', 'seg', 'rm', 'signal', 'evid', 'detected', 'type', 'pri', 'score', 'status', 'action', 'nrec', 'toprec', 'rating', 'amount', 'estimate', 'created', 'expiry', 'updated', 'actst', 'outcome'],
  acts: ['id', 'title', 'cid', 'cname', 'oid', 'otype', 'ch', 'rm', 'created', 'sched', 'done', 'status', 'outcome', 'fu', 'recs', 'req', 'notes'],
  cust: ['id', 'name', 'seg', 'risk', 'aum', 'rm', 'last', 'status', 'opps', 'acct'],
} as const;
const fields = (ks: readonly string[]) => ks.map((k) => ({ k, l: k, ok: true }));
beforeEach(() => { localStorage.clear(); });

describe('Export columns [EX-02] [EX-03]', () => {
  it('[EX-02] every column of an export kind is in exactly one group, in the order of the table, and the essential set is part of the columns', () => {
    for (const kind of ['opps', 'acts', 'cust'] as const) {
      const g = colGroups(kind, fields(KEYS[kind])), flat = g.flatMap((x) => x.fields.map((f) => f.k));
      expect([...flat].sort()).toEqual([...KEYS[kind]].sort()); expect(new Set(flat).size).toBe(flat.length);
      for (const k of EXP_ESSENTIAL[kind]) expect(KEYS[kind], kind + ' ' + k).toContain(k);
      expect(Object.values(EXP_GROUPS[kind]).flat().length).toBe(KEYS[kind].length);
    }
  });
  it('[EX-02] a kind without a defined grouping (the tables of the workspace) is one group with all its columns and has no essential preset', () => {
    const g = colGroups('kit', fields(['a', 'b', 'c']));
    expect(g).toHaveLength(1); expect(g[0]!.g).toBe('all'); expect(g[0]!.fields.map((f) => f.k)).toEqual(['a', 'b', 'c']);
    expect(colPreset('kit', 'essential', fields(['a', 'b', 'c']))).toBeNull();
  });
  it('[EX-03] the presets: Essential is the defined set (only columns the person may export), All is every allowed column, and My last choice is what was applied last for that kind', () => {
    const f = fields(KEYS.opps).map((x) => (x.k === 'cid' ? { ...x, ok: false } : x));
    expect([...colPreset('opps', 'essential', f)!].sort()).toEqual([...EXP_ESSENTIAL.opps].sort());
    expect(colPreset('opps', 'all', f)!.has('cid')).toBe(false); expect(colPreset('opps', 'all', f)!.size).toBe(22);
    expect(loadLastCols('opps')).toBeNull();
    saveLastCols('opps', new Set(['id', 'cname', 'ghost'])); expect([...loadLastCols('opps')!].sort()).toEqual(['cname', 'ghost', 'id']);
    expect([...colPreset('opps', 'last', f)!].sort()).toEqual(['cname', 'id']);   // a saved column that no longer exists is dropped
    expect(colPreset('acts', 'last', fields(KEYS.acts))).toBeNull();   // another kind has its own choice
  });
});
