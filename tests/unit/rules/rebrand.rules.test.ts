// Rule guard BR-09 (owner decision 2026-11-15, DS 2.114.0): the application is named Kora and the previous name never comes back. Do not weaken a test to make it pass.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BDEF } from '../../../src/design-system/tokens/palette';
import { KORA_LOGO_DARK, KORA_LOGO_LIGHT, KORA_MARK, withDefaultLogos } from '../../../src/design-system/tokens/koraLogo';
import en from '../../../src/i18n/en.json';
import id from '../../../src/i18n/id.json';

describe('Rebrand to Kora (BR-09)', () => {
  it('[BR-09] the default app name is Kora and nothing is stored as uploaded: the Kora logos show until the client uploads one or renames the app; the tagline is unchanged', () => {
    expect(BDEF.appName).toBe('Kora'); expect(BDEF.logoLight).toBe(''); expect(BDEF.logoDark).toBe('');
    expect(withDefaultLogos(BDEF)).toMatchObject({ logoLight: KORA_LOGO_LIGHT, logoDark: KORA_LOGO_DARK, favicon: KORA_MARK });
    expect(withDefaultLogos({ ...BDEF, logoLight: 'data:x' })).toMatchObject({ logoLight: 'data:x', logoDark: '', favicon: '' });
    expect(withDefaultLogos({ ...BDEF, appName: 'Acme Bank' })).toMatchObject({ logoLight: '', logoDark: '', favicon: '' });
    expect((id as Record<string, string>)['app.tagline']).toBe('Dari Data Customer menjadi Tindakan Customer.');
    expect((en as Record<string, string>)['app.tagline']).toBe('From Customer Data to Customer Action.');
  });
  it('[BR-09] no tracked file or file name holds the previous name or what its abbreviation stood for', () => {
    const files = execFileSync('git', ['ls-files', '-z'], { maxBuffer: 64 * 1024 * 1024 }).toString().split('\0').filter(Boolean).filter((f) => f !== 'tests/unit/rules/rebrand.rules.test.ts');
    const prev = new RegExp(['c', 'e', 'o', 's'].join(''), 'i'), expansion = new RegExp(['customer engagement ', 'os'].join(''), 'i');
    const bad: string[] = [];
    for (const f of files) {
      if (prev.test(f)) bad.push(f);
      if (/\.(png|jpg|jpeg|webp|gif|ico|woff2?|ttf|zip|pdf|xlsx)$/i.test(f)) continue;
      let s = ''; try { s = readFileSync(f, 'utf8'); } catch { continue; }
      if (prev.test(s) || expansion.test(s)) bad.push(f);
    }
    expect(bad, 'files that still name the previous product').toEqual([]);
  });
});
