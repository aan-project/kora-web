// Rule guards: the Approver and the Auditor right of the Branch Manager (RL-01, RL-02, RL-09; owner decision 2026-11-19: a Branch Manager approves, an Administrator publishes, the Branch Manager reads the log of the branch).
// The approval commands themselves are guarded by workflow.rules.test.ts [RL-02] [RL-03] and suphome.rules.test.tsx [RL-06]. A failing test here means a rule is broken: do not weaken it.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { LG_CATS, LG_TEAM, type LogEntry, lgCanSee, mylogList, type LogViewer } from '../../../src/domain/log';
import { ROLES, ROLE_KEYS } from '../../../src/domain/roles/roles';
import { MyLogView } from '../../../src/features/log/LogViews';
import { translate } from '../../../src/i18n';

const TEAM = ['Andi Wijaya', 'Rizky Pratama'];
const E = (id: string, u: string, cat: string): LogEntry => ({ id, ts: '2026-11-18T10:00:00', u, r: 'rm', cat, a: 'x', o: null, m: null, d: null, ok: true, scr: '', dev: '', ip: '' });
const ALL: LogEntry[] = [E('1', 'Andi Wijaya', 'auth'), E('2', 'Andi Wijaya', 'biz'), E('3', 'Rizky Pratama', 'cfg'), E('4', 'Rizky Pratama', 'deny'), E('5', 'Somebody Else', 'biz'), E('6', 'Somebody Else', 'auth')];
const viewer = (perms: string[]): LogViewer => ({ name: 'Yohanes Setiawan', has: (p) => perms.includes(p), team: TEAM, objIn: () => false });
const SUP = ROLES.sup.perms.slice(), SUP_BEFORE = SUP.filter((p) => p !== 'log.view.branch');

describe('the log of the branch [RL-09]', () => {
  it('[RL-09] the Branch Manager has log.view.branch and sees every category of the people of the branch, nothing of anybody else; before the handover only business, change and export', () => {
    const v = viewer(SUP), old = viewer(SUP_BEFORE);
    expect(ALL.filter((e) => lgCanSee(e, v)).map((e) => e.id)).toEqual(['1', '2', '3', '4']);   // the auth, cfg and deny entries of the branch are there; 5 and 6 belong to somebody else
    expect(ALL.filter((e) => lgCanSee(e, old)).map((e) => e.id)).toEqual(['2']);
    const r = mylogList(ALL, { mper: 'all' }, true, v); expect(r.L.map((e) => e.id).sort()).toEqual(['1', '2', '3', '4']); expect([...r.cats]).toEqual([...LG_CATS]);
    const o = mylogList(ALL, { mper: 'all' }, true, old); expect(o.L.map((e) => e.id)).toEqual(['2']); expect([...o.cats]).toEqual([...LG_TEAM]);
  });
  it('[RL-09] only the Branch Manager has log.view.branch; the Administrator keeps log.view.all and log.export; the others have neither', () => {
    expect(ROLE_KEYS.filter((k) => ROLES[k].perms.includes('log.view.branch'))).toEqual(['sup']);
    expect(ROLES.adm.perms).toEqual(expect.arrayContaining(['log.view.all', 'log.export'])); expect(ROLES.sup.perms).not.toContain('log.view.all'); expect(ROLES.sup.perms).not.toContain('log.export');
    for (const k of ['rm', 'mkt'] as const) { expect(ROLES[k].perms).not.toContain('log.view.branch'); expect(ROLES[k].perms).not.toContain('log.view.all'); }
  });
  it('[RL-09] the Team tab has Export log only when the viewer can export it (the Branch Manager); the text exists in English and Indonesian', () => {
    const env = { lang: 'en', users: [] } as never, base = { team: true, hasTeam: true, L: ALL.slice(0, 2), lim: 30, cats: [...LG_CATS], members: TEAM, mem: '', mcat: '', mper: 'all', env, failed: false, onTab: () => undefined, onField: () => undefined, onMore: () => undefined, onOpen: () => undefined, onRetry: () => undefined };
    const html = (onExport?: () => void) => renderToStaticMarkup(<PrefsProvider><MyLogView {...base} onExport={onExport} /></PrefsProvider>);
    expect(html(() => undefined)).toContain(translate('en', 'lg.export')); expect(html()).not.toContain(translate('en', 'lg.export'));
    for (const k of ['pl.sig.approve', 'pl.log.view.branch', 'sr.approve', 'sr.e.self', 'sr.toast.approve', 'sr.st.approved', 'tbl.srApprove', 'lg.a.srapprove', 'nt.approved.t']) { expect(translate('en', k), k).toBeTruthy(); expect(translate('id', k), k).toBeTruthy(); expect(translate('en', k)).not.toBe(k); }
  });
});
