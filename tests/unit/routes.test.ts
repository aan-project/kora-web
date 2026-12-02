import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ROUTES, resolveRoute } from '../../src/app/routing/routes';

const perm = JSON.parse(readFileSync('baseline/golden/permissions.json', 'utf8')) as { ROUTES: string[] };
const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, { final_hash: string }>>;

describe('route resolver equals the prototype (golden route x role matrix)', () => {
  it('has the 18 prototype route keys in order', () => { expect([...ROUTES].filter((r) => r !== 'help' && r !== 'issues' && r !== 'quiet')).toEqual(perm.ROUTES.filter((r: string) => r !== 'marketing')); });   // Marketing was removed on 2026-11-20; Help Center (HC-01) is a route of Kora that the prototype did not have
  for (const [role, rows] of Object.entries(gold)) {
    if (role === 'mkt') continue;   // the role was removed (2026-11-20)
    it(`signed in, role ${role}: every golden final hash`, () => {
      for (const [key, cell] of Object.entries(rows)) {
        if (key.startsWith('marketing')) continue;   // the page was removed (2026-11-20)
        const r = resolveRoute('#/' + key, true);
        expect(r.kind === 'redirect' ? r.to : '#/' + key).toBe(cell.final_hash);
      }
    });
  }
  it('signed out: everything except #/login goes to #/login', () => {
    for (const k of ['home', 'rules/SRL-001', 'administration', 'no-such-route', '']) expect(resolveRoute('#/' + k, false)).toEqual({ kind: 'redirect', to: '#/login' });
    expect(resolveRoute('#/login', false)).toEqual({ kind: 'login' });
  });
  it('parses arg and sub with URI decoding; malformed escapes do not throw', () => {
    expect(resolveRoute('#/rules/SRL-001/edit', true)).toEqual({ kind: 'page', route: 'rules', arg: 'SRL-001', sub: 'edit' });
    expect(resolveRoute('#/customers/CUS%2D0001', true)).toMatchObject({ arg: 'CUS-0001' });
    expect(resolveRoute('#/opportunities/100%', true)).toMatchObject({ arg: '100%' });
  });
});
