// Rule guards: the Supervisor Home KPI cards of the own proposals (RL-05) and the missing self-approval error (RL-06); owner decision 2026-11-01. A failing test is a broken rule: do not weaken it.
import { beforeEach, describe, expect, it } from 'vitest';
import { dictionaries } from '../../../src/i18n';
import { supProposals } from '../../../src/domain/home/supHome';
import { srSeed, srRejectCheck, srApproveCheck, srApproveApply, srPublishCheck, type SrRule, type SrCtx } from '../../../src/domain/rules';
import { createSeed } from '../../../src/domain/data/seed';
import { renderSup } from '../helpers/supFixture';

const ME = 'Yohanes Setiawan';
const mk = (id: string, status: string, owner: string, extra: Partial<SrRule> = {}): SrRule => ({ ...(srSeed()[0] as SrRule), id, status, owner, rev: null, ...extra }) as SrRule;
beforeEach(() => { localStorage.clear(); });

describe('the Supervisor Home counts the own proposals [RL-05]', () => {
  it('[RL-05] seed: Yohanes Setiawan has two proposals waiting for an Administrator, nothing rejected, published or drafted', () => {
    expect(supProposals(srSeed(), ME)).toEqual({ waiting: 2, rejected: 0, draft: 0, published: 0 });
    expect(supProposals(srSeed(), 'Andi Wijaya')).toEqual({ waiting: 0, rejected: 0, draft: 1, published: 0 });
    expect(supProposals(srSeed(), 'Ratih Anggraeni')).toEqual({ waiting: 0, rejected: 1, draft: 0, published: 0 });
  });
  it('[RL-05] only the rules of the person count; a revision of a published rule is a proposal, a live rule is published, archived is neither', () => {
    const rules = [mk('A', 'proposed', ME), mk('B', 'rejected', ME), mk('C', 'draft', ME), mk('D', 'active', ME), mk('E', 'paused', ME), mk('F', 'archived', ME), mk('G', 'proposed', 'Other Person'),
      mk('H', 'active', ME, { rev: { status: 'proposed', owner: ME } as unknown as SrRule['rev'] })];
    expect(supProposals(rules, ME)).toEqual({ waiting: 2, rejected: 1, draft: 1, published: 3 });
  });
  it('[RL-05] the Home shows the four labels in English and Indonesian, and none of the removed review texts', () => {
    const en = renderSup('en', []), id = renderSup('id', []);
    for (const k of ['sh.k1', 'sh.k2', 'sh.k3', 'sh.k4']) { expect(en).toContain(dictionaries.en[k]); expect(id).toContain(dictionaries.id[k]); }
    expect(en).not.toContain('Waiting for my review'); expect(en).not.toContain('Sent back for changes'); expect(en).not.toContain('Approved, not published');
  });
});

describe('no self-approval [RL-06]', () => {
  it('[RL-06] nobody approves or rejects a proposal they made themselves; another Branch Manager can; an Administrator publishes an approved rule of their own', () => {
    expect(dictionaries.en['sr.e.self']).toBeTruthy(); expect(dictionaries.id['sr.e.self']).toBeTruthy();
    const S = createSeed(), rules = srSeed(), own = rules.find((r) => r.id === 'SRL-006') as SrRule;
    const mk = (role: string, actor: string) => ({ rules, role, actor, fx: () => false, d: { CUS: S.CUS, OPPS: S.OPPS, TXN: S.TXN }, lang: 'en' }) as unknown as SrCtx;
    expect(srRejectCheck('SRL-006', 'x', mk('sup', own.owner))?.err).toBe('self'); expect(srApproveCheck('SRL-006', mk('sup', own.owner))?.err).toBe('self');
    expect(srRejectCheck('SRL-006', 'x', mk('sup', 'Another Branch Manager'))).toBeNull(); expect(srApproveCheck('SRL-006', mk('sup', 'Another Branch Manager'))).toBeNull();
    own.owner = 'Fikri Ramadhan'; (own as { submitted?: unknown }).submitted = { by: 'Fikri Ramadhan', at: '2026-11-19' };
    expect(srApproveCheck('SRL-006', mk('adm', 'Fikri Ramadhan'))?.denied).toBe('sig.approve'); expect(srApproveCheck('SRL-006', mk('sup', 'Yohanes Setiawan'))).toBeNull();
    srApproveApply('SRL-006', mk('sup', 'Yohanes Setiawan')); expect(srPublishCheck('SRL-006', true, mk('adm', 'Fikri Ramadhan'))).toBeNull();   // an Administrator publishes their own proposal once it is approved
  });
});
