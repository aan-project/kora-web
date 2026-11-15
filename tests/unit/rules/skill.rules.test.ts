// Rule guards SK-01 to SK-03 (decisions made by the agent 2026-11-13, confirmed by the owner 2026-11-14): audit and compare tools of the published skill.
// The skill source is git-ignored (tmp/skill-update/work/design-system, the skill folder was renamed from praisindo-design-system by the owner 2026-11-15, SD-01): the tests are skipped where it is absent. A failing test is a broken rule: do not weaken it.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const S = 'tmp/skill-update/work/design-system/scripts';
const has = existsSync(`${S}/audit.mjs`);
const audit = has ? readFileSync(`${S}/audit.mjs`, 'utf8') : '';
const cmp = has ? readFileSync(`${S}/compare-ds.mjs`, 'utf8') : '';

describe.skipIf(!has)('skill tools (SK)', () => {
  it('[SK-01] the audit skips an info Alert (React intent="info" and markup class "al i-info") for CD-08', () => {
    expect(audit).toMatch(/intent=\["']info\["']\/\.test\(t\.attrs\)\) continue/);
    expect(audit).toContain('al(?! i-info)');
  });
  it('[SK-02] the audit skips FM-01 for a control that sets a preference (setPref)', () => {
    expect(audit).toMatch(/setPref\\\(\/\.test\(t\.attrs\)\) continue/);
  });
  it('[SK-03] compare-ds needs 95% by default, 65% for the Sidebar and 90% for the Design page', () => {
    expect(cmp).toContain("arg('min', '95')");
    expect(cmp).toMatch(/name: 'Sidebar'[^}]*min: 65/);
    expect(cmp).toMatch(/name: 'Design page'[^}]*min: 90/);
  });
});
