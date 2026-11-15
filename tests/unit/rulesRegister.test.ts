// Meta test for docs/design-system/rules-register.md: the register and the rule tests must agree. It fails when an active rule has no test, a tagged test has no
// register row, an id is used twice, an "owner decision" rule is missing from the Konflik section, or a fixme / todo test is not listed under Regresi.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const REG = readFileSync('docs/design-system/rules-register.md', 'utf8');
const walk = (d: string): string[] => (existsSync(d) ? readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; }) : []);
const TAG = /\[([A-Z]{2,4}-\d{2})\]/g;
interface Row { id: string; rule: string; status: string; test: string }
const rows: Row[] = REG.split('\n').filter((l) => /^\| [A-Z]{2,4}-\d{2} \|/.test(l)).map((l) => { const c = l.split('|').map((x) => x.trim()); return { id: c[1]!, rule: c[2]!, status: c[5]!, test: c[6]! }; })
  .filter((r) => !!r.status);
const section = (name: string) => { const a = REG.indexOf('## ' + name); const b = REG.indexOf('\n## ', a + 3); return REG.slice(a, b < 0 ? undefined : b); };
const ruleFiles = [...walk('tests/unit/rules'), ...walk('tests/unit/entities'), ...walk('tests/e2e/rules')].filter((f) => /\.(test|spec)\.tsx?$/.test(f));
const tagged = new Map<string, { file: string; text: string }[]>();
for (const f of ruleFiles) { const s = readFileSync(f, 'utf8'); for (const m of s.matchAll(TAG)) { const l = tagged.get(m[1]!) ?? []; l.push({ file: f, text: s }); tagged.set(m[1]!, l); } }

describe('rules register', () => {
  it('has rows, every area section and the Konflik and Regresi sections', () => {
    expect(rows.length).toBeGreaterThan(100); for (const s of ['Konflik', 'Regresi', 'Shell / Sidebar', 'Tabel', 'Kanban / Opportunity', 'Design page', 'Branding / Logo', 'Mobile', 'Aksesibilitas']) expect(REG).toContain('## ' + s);
  });
  it('(c) no id is used twice and every status is aktif, "digantikan oleh <id>" or "perlu keputusan owner"', () => {
    const ids = rows.map((r) => r.id); expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([]);
    for (const r of rows) expect(r.status, r.id).toMatch(/^(aktif|digantikan oleh [A-Z]{2,4}-\d{2}.*|perlu keputusan owner)$/);
    for (const r of rows.filter((x) => x.status.startsWith('digantikan'))) { const to = /([A-Z]{2,4}-\d{2})/.exec(r.status)![1]!; expect(ids, `${r.id} -> ${to}`).toContain(to); }
  });
  it('(a) every active rule has a test file that exists and carries its [ID] tag', () => {
    const bad: string[] = [];
    for (const r of rows.filter((x) => x.status === 'aktif')) {
      const m = /^(.+?)::\[([A-Z]{2,4}-\d{2})\]$/.exec(r.test); if (!m || m[2] !== r.id) { bad.push(`${r.id}: test column "${r.test}"`); continue; }
      if (!existsSync(m[1]!)) { bad.push(`${r.id}: ${m[1]} does not exist`); continue; }
      if (!readFileSync(m[1]!, 'utf8').includes(`[${r.id}]`)) bad.push(`${r.id}: no [${r.id}] in ${m[1]}`);
    }
    expect(bad).toEqual([]);
  });
  it('(b) every tagged rule test has a register row, and an active one', () => {
    const regIds = new Map(rows.map((r) => [r.id, r.status])); const bad = [...tagged.keys()].filter((id) => !regIds.has(id) || regIds.get(id) !== 'aktif'); expect(bad).toEqual([]);
  });
  it('(d) every "perlu keputusan owner" rule is listed in the Konflik section, and Konflik lists only such rules', () => {
    const k = section('Konflik'); const owner = rows.filter((r) => r.status === 'perlu keputusan owner').map((r) => r.id);
    for (const id of owner) expect(k, id).toContain(`| ${id} |`);
    const inK = [...k.matchAll(/^\| ([A-Z]{2,4}-\d{2}) \|/gm)].map((m) => m[1]!); for (const id of inK) expect(owner, id).toContain(id);
  });
  it('a fixme / todo rule test is listed under Regresi with its id', () => {
    const reg = section('Regresi'); const bad: string[] = [];
    for (const f of ruleFiles) for (const m of readFileSync(f, 'utf8').matchAll(/(?:test|it)\.(?:fixme|todo)\(\s*['"`]\[([A-Z]{2,4}-\d{2})\]/g)) if (!reg.includes(m[1]!)) bad.push(`${m[1]} in ${f}`);
    expect(bad).toEqual([]);
  });
  it('the external signals section (P5, owner decision 2026-10-28) lists XS-01 to XS-16, all active, each with a test that carries its tag', () => {
    const ids = Array.from({ length: 16 }, (_, i) => 'XS-' + String(i + 1).padStart(2, '0')), act = new Set(rows.filter((r) => r.status === 'aktif').map((r) => r.id));
    expect(ids.filter((i) => !act.has(i) || !tagged.has(i))).toEqual([]); expect(section('Sinyal eksternal (sistem asal ke Opportunity)')).toContain('| XS-16 |');
  });
  it('the rule data availability section (P6a, owner decision 2026-10-28) lists DQ-01 to DQ-08, all active, each with a test that carries its tag', () => {
    const ids = Array.from({ length: 8 }, (_, i) => 'DQ-' + String(i + 1).padStart(2, '0')), act = new Set(rows.filter((r) => r.status === 'aktif').map((r) => r.id));
    expect(ids.filter((i) => !act.has(i) || !tagged.has(i))).toEqual([]); expect(section('Ketersediaan data rule (data hilang dan operator tak dikenal)')).toContain('| DQ-08 |');
  });
  it('the entity foundation section (P6c stage 1, owner decision 2026-10-29) lists EN-01 to EN-12, all active, each with a test that carries its tag', () => {
    const ids = Array.from({ length: 12 }, (_, i) => 'EN-' + String(i + 1).padStart(2, '0')), act = new Set(rows.filter((r) => r.status === 'aktif').map((r) => r.id));
    expect(ids.filter((i) => !act.has(i) || !tagged.has(i))).toEqual([]); expect(section('Entitas goal dan asuransi (fondasi data, P6c tahap 1)')).toContain('| EN-12 |');
  });
  it('the derived features, NOT and field-to-field section (P6b, owner decision 2026-10-29) lists FT-01 to FT-09, all active, each with a test that carries its tag', () => {
    const ids = Array.from({ length: 9 }, (_, i) => 'FT-' + String(i + 1).padStart(2, '0')), act = new Set(rows.filter((r) => r.status === 'aktif').map((r) => r.id));
    expect(ids.filter((i) => !act.has(i) || !tagged.has(i))).toEqual([]); expect(section('Fitur turunan, NOT dan field-vs-field (P6b)')).toContain('| FT-09 |');
  });
  it('the evaluation per entity section (P6c stage 2, owner decision 2026-10-29) lists PE-01 to PE-18, all active, each with a test that carries its tag', () => {
    const ids = Array.from({ length: 18 }, (_, i) => 'PE-' + String(i + 1).padStart(2, '0')), act = new Set(rows.filter((r) => r.status === 'aktif').map((r) => r.id));
    expect(ids.filter((i) => !act.has(i) || !tagged.has(i))).toEqual([]); expect(section('Evaluasi rule per entitas (P6c tahap 2)')).toContain('| PE-18 |');
  });
  it('the interface of the evaluation per entity section (P6c stage 3, owner decision 2026-10-29) lists UI-01 to UI-12, all active, each with a test that carries its tag', () => {
    const ids = Array.from({ length: 12 }, (_, i) => 'UI-' + String(i + 1).padStart(2, '0')), act = new Set(rows.filter((r) => r.status === 'aktif').map((r) => r.id));
    expect(ids.filter((i) => !act.has(i) || !tagged.has(i))).toEqual([]); expect(section('Antarmuka evaluasi per entitas (P6c tahap 3)')).toContain('| UI-12 |');
  });
  it('the rule pack R01-R20 section (owner decision 2026-10-29) lists PK-01 to PK-10, all active, each with a test that carries its tag', () => {
    const ids = Array.from({ length: 10 }, (_, i) => 'PK-' + String(i + 1).padStart(2, '0')), act = new Set(rows.filter((r) => r.status === 'aktif').map((r) => r.id));
    expect(ids.filter((i) => !act.has(i) || !tagged.has(i))).toEqual([]); expect(section('Paket rule R01-R20 (draft)')).toContain('| PK-10 |');
  });
  it('the priority rules the owner named all have a test: sidebar, avatar menu, Design page menu, Tenor, tables, badges, buttons, Kanban, logo, tooltip, phone / money', () => {
    const must = ['SB-04', 'SB-05', 'SB-06', 'SB-08', 'SB-02', 'SB-09', 'SB-20', 'SB-31', 'SB-21', 'AV-01', 'AV-02', 'DS-19', 'FM-08', 'TB-01', 'TB-03', 'TB-06', 'TB-08', 'BD-02', 'BD-01', 'BT-01', 'BT-02', 'KB-02', 'KB-03', 'KB-05', 'KB-01', 'BR-01', 'BR-04', 'CD-10', 'FM-03', 'FM-04', 'FM-09'];
    const act = new Set(rows.filter((r) => r.status === 'aktif').map((r) => r.id)); expect(must.filter((i) => !act.has(i) || !tagged.has(i))).toEqual([]);
  });
});
