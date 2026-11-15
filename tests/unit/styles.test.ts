import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

describe('migrated stylesheet equals the prototype <style> (golden)', () => {
  const g = JSON.parse(readFileSync('baseline/golden/css-source.json', 'utf8')) as { css_sha256: string; css_length_chars: number; files: string[] };
  const dir = 'src/design-system/styles/';
  it('index.css imports exactly the golden file list, in order', () => {
    const imports = [...readFileSync(dir + 'index.css', 'utf8').matchAll(/@import '\.\/([^']+)';/g)].map((m) => m[1]);
    expect(imports).toEqual(g.files);
  });
  it('concatenation is byte-equal (hash and length)', () => {
    const css = g.files.map((f) => readFileSync(dir + f, 'utf8')).join('');
    expect(css.length).toBe(g.css_length_chars);
    expect(createHash('sha256').update(css).digest('hex')).toBe(g.css_sha256);
  });
});
