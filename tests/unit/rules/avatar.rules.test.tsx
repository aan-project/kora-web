// Rule guard PIC-01 to PIC-03 (owner decision 2026-12-14): the people of the bank show a picture, customers show their initials; the picture is the same as in Kora Apps.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Avatar } from '../../../src/design-system/components/Avatar';
import { ProfileCardBody } from '../../../src/design-system/components/ProfileCard';
import { avatarOf } from '../../../src/design-system/components/avatarOf';

/** Computed with the Dart functions of KoraAvatar (kora-app lib/components/kora_small_parts.dart); the set of the six demo people is given by the owner. */
const DEMO: readonly [string, number, 'm' | 'f', string][] = [
  ['Andi Wijaya', 13, 'm', 'warning'], ['Rizky Pratama', 11, 'm', 'warning'], ['Maya Putri', 34, 'f', 'success'],
  ['Dewi Lestari', 37, 'f', 'success'], ['Yohanes Setiawan', 29, 'm', 'purple'], ['Fikri Ramadhan', 37, 'm', 'warning'],
];
/** No gender given: the set comes from the seed, as Dart does it. */
const HASHED: readonly [string, number, 'm' | 'f', string][] = [
  ['Teguh Wibisono', 39, 'm', 'warning'], ['Dina Marlina', 18, 'f', 'purple'], ['Eko Prasetyo', 22, 'm', 'info'], ['Fitri Handayani', 27, 'f', 'purple'],
];
const q = (node: React.ReactElement) => new DOMParser().parseFromString(renderToStaticMarkup(node), 'text/html').body;

describe('[PIC-02] the picture of a person is chosen as in Kora Apps', () => {
  it('[PIC-02] number, set and tint of the demo people and of the Depok people', () => {
    for (const [name, n, set, tint] of [...DEMO, ...HASHED]) expect(avatarOf(name), name).toEqual({ n, set, tint });
  });
  it('[PIC-02] 40 pictures of each set are in the project', () => {
    const files = readdirSync('src/assets/avatars').filter((f) => f.endsWith('.svg'));
    expect(files.filter((f) => f.startsWith('avatar_m_')).length).toBe(40);
    expect(files.filter((f) => f.startsWith('avatar_f_')).length).toBe(40);
  });
});

describe('[PIC-01] people of the bank show a picture, customers their initials', () => {
  it('[PIC-01] the picture variant draws a decorative image on the tint and keeps the size class', () => {
    const e = q(<Avatar name="Andi Wijaya" variant="picture" cls="hav" />).firstElementChild!;
    expect(e.className).toBe('hav avp avp-warning');
    expect(e.getAttribute('aria-hidden')).toBe('true');
    expect(e.querySelector('img')!.getAttribute('src')).toMatch(/avatar_m_13/);
    expect(e.querySelector('img')!.getAttribute('alt')).toBe('');
    expect(e.textContent).toBe('');
  });
  it('[PIC-01] the initials variant is the look of before', () => {
    expect(renderToStaticMarkup(<Avatar name="Budi Santoso" />)).toBe('<span class="hav" aria-hidden="true">BS</span>');
  });
  it('[PIC-01] the profile card of a user has the picture, the card of a customer the initials', () => {
    expect(q(<ProfileCardBody data={{ name: 'Maya Putri', picture: true }} />).querySelector('.pcx-f img')!.getAttribute('src')).toMatch(/avatar_f_34/);
    expect(q(<ProfileCardBody data={{ name: 'Budi Santoso' }} />).querySelector('.pcx-f')!.textContent).toBe('BS');
  });
  it('[PIC-01] no screen draws the avatar of a person by hand', () => {
    for (const f of ['app/shell/UserMenu.tsx', 'features/auth/LoginView.tsx', 'features/profile/MyProfileDrawer.tsx', 'features/analytics/RmDetailPage.tsx', 'features/admin/BrandingView.tsx']) {
      expect(readFileSync('src/' + f, 'utf8'), f).not.toMatch(/className="(av|hav|c3av)"/);
    }
  });
});

describe('[PIC-03] the credit of the pictures is shown', () => {
  it('[PIC-03] a Help article in both languages names the author and the licence', () => {
    for (const lang of ['en', 'id']) {
      const f = `src/content/help/${lang}/help-credits.md`;
      expect(existsSync(f), f).toBe(true);
      const s = readFileSync(f, 'utf8');
      for (const word of ['Johan Melin', 'CC BY 4.0', 'DiceBear']) expect(s).toContain(word);
    }
  });
});
