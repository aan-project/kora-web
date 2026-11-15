// Rule guard VN-01 (owner decision 2026-11-15, DS 2.107.0): the version of the design system and of the skill is MAJOR.MINOR.PATCH. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../../../src/domain/help/version';

const log = readFileSync('docs/design-system/changelog.md', 'utf8');
const lines = log.split('\n').filter((l) => /^- \*\*\d/.test(l));   // the one note "<2.30>" (a line about before 2.30) is not a version line
describe('Version of the design system (VN-01)', () => {
  it('[VN-01] every line of the changelog starts with a three-part version and a date, newest first', () => {
    expect(lines.length).toBeGreaterThan(100);
    for (const l of lines) expect(l, l.slice(0, 40)).toMatch(/^- \*\*\d+\.\d+\.\d+\*\* \(\d{4}-\d{2}-\d{2}\) /);
    const v = lines.map((l) => /\*\*([\d.]+)\*\*/.exec(l)![1]!.split('.').map(Number));
    for (let i = 1; i < v.length; i++) { const a = v[i - 1]!, b = v[i]!; expect(a[0]! > b[0]! || (a[0] === b[0] && (a[1]! > b[1]! || (a[1] === b[1] && a[2]! >= b[2]!))), `${a.join('.')} before ${b.join('.')}`).toBe(true); }
  });
  it('[VN-01] the version of the app, of the Help articles and of the document is the newest line of the changelog', () => {
    const newest = /\*\*(\d+\.\d+\.\d+)\*\*/.exec(lines[0]!)![1]!;
    expect(APP_VERSION).toBe(newest);
    expect(readFileSync('docs/DESIGN_SYSTEM.md', 'utf8')).toContain(`Version **${newest}**`);
  });
  it('[VN-01] the migration log writes its versions in three parts', () => {
    for (const l of readFileSync('docs/migration-log.md', 'utf8').split('\n').filter((x) => /^- \d+\.\d+ \(\d{4}-/.test(x) || /^- \d+\.\d+\.\d+ \(/.test(x))) expect(l, l.slice(0, 30)).toMatch(/^- \d+\.\d+\.\d+ \(/);
  });
});
