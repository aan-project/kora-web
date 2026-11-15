// The commands of the rule pack R01-R20 (rules PK-02 to PK-04, owner decision 2026-10-29): load the 19 definitions as DRAFTS with the mark of the pack, and delete the rules that carry the mark. Pure: the rules, the actor and the language are
// the context; nothing publishes a rule or runs anything. A rule of the pack is made like a rule the editor saves for the first time, so it is stored in the shape of the model (schema 5) and goes through versions, diff and maker-checker as any rule.
import { translate } from '../../i18n';
import { TODAY } from '../data/dates.ts';
import { nextId } from '../marketing/seed.ts';
import { roleHas } from '../roles/access.ts';
import { PACK_ID, PACK_R, PACK_TAG, type PItem, type PL, type PackDef } from './pack/defs.ts';
import { srDerive, srGroupNew, srUid, type SrBranch, type SrGroup, type SrLeaf, type SrRelBlock, type SrRule, type SrScope } from './model.ts';
import { srEv } from './validate.ts';
import type { SrCtx, SrLogReq, SrOut } from './workflow.ts';

export { PACK_ID, PACK_R, PACK_TAG } from './pack/defs.ts';
const leaf = (x: PL): SrLeaf => ({ t: 'c', id: srUid('c'), f: x[0], op: x[1], v: x[2], v2: x[3] ?? '', ...(x[4] ? { ref: { f: x[4][0], k: x[4][1] === '1' ? '' : x[4][1] } } : {}) });
const tree = (items: readonly PItem[]): SrGroup => { const g = srGroupNew('and'); items.forEach((i) => { if (i[0] === 'or') { const o = srGroupNew('or'); (i.slice(1) as PL[]).forEach((l) => o.kids.push(leaf(l))); g.kids.push(o); } else g.kids.push(leaf(i as PL)); }); return g; };
/** The rules of the pack that are in a list (the mark is `pack`). */
export const srPackRules = (rules: readonly SrRule[]): SrRule[] => rules.filter((r) => (r as { pack?: { id?: string } }).pack?.id === PACK_ID);
const keyOf = (r: SrRule): string => (r as unknown as { pack: { key: string } }).pack.key;

/** The rule a definition makes, in the language `lang`: a draft owned by `actor`, with the mark of the pack and the conditions of the definition. */
export function srPackMake(d: PackDef, lang: 'en' | 'id', id: string, actor: string, role: string): SrRule {
  const L = (x: { en: string; id: string }): string => x[lang];
  const r: Record<string, unknown> = {
    id, name: d.key + ' · ' + L(d.title), type: d.type, kind: 'signal', status: 'draft', ver: 0, owner: actor, ownerRole: role, created: TODAY, updated: TODAY, hist: [], ev: [], rev: null, rej: '', note: L(d.needs) + (d.embedded ? ' ' + L(d.embedded) : ''),
    tree: tree(d.cust ?? []), sev: d.sev, why: L(d.why), from: '', to: '', g: { cool: d.cool, stale: 2, cap: 10 }, w: null, recs: null, miss: 'ne', obj: L(d.desc), tags: [PACK_TAG, d.key.toLowerCase(), ...(d.review ? ['activity-review'] : [])], review: '',
    pack: { id: PACK_ID, key: d.key },
  };
  if (d.scope) r.scope = { kind: d.scope[0], tree: tree(d.scope.slice(1) as PItem[]) } as SrScope;
  if (d.blocks) r.relationBlocks = d.blocks.map(([rel, ...it]): SrRelBlock => ({ id: srUid('b'), rel, tree: tree(it as PItem[]) }));
  if (d.any) r.anyOf = d.any.map((a): SrBranch => ({ id: srUid('a'), lv: a.lv, ...(a.rel ? { rel: a.rel } : {}), tree: tree(a.items) }));
  const n = r as unknown as SrRule; srDerive(n); return n;
}
const log = (c: SrCtx, a: string, m: Record<string, unknown>): SrLogReq => ({ cat: 'cfg', a, o: { t: 'sr', id: '' }, m, d: null, ok: true, who: c.actor });
const denied = (): SrOut => ({ ok: false, denied: 'adm.signals', toast: { key: 'perm.action' }, logs: [] });
/** Rule PK-02: loads the pack. Administrator only; with the entity pack off it asks first (`ask: packload`); a rule of the pack that is already there is skipped (idempotent). */
export function srPackLoad(c: SrCtx, packOn: boolean): SrOut {
  if (!roleHas(c.role, 'adm.signals')) return denied();
  if (!packOn) return { ok: false, logs: [], ask: { k: 'packload', id: '' } };
  const have = new Set(srPackRules(c.rules).map(keyOf)); let n = 0;
  for (const d of PACK_R) {
    if (have.has(d.key)) continue;
    const r = srPackMake(d, c.lang, nextId('SRL', c.rules), c.actor, c.role); srEv(r, 'created', { by: c.actor, role: c.role, note: translate(c.lang, 'sr.pack.note'), ...(c.tm ? { tm: c.tm } : {}) }); c.rules.push(r); n++;
  }
  return { ok: true, logs: [log(c, 'srpackload', { n, s: PACK_R.length - n })], toast: { key: n ? 'sr.toast.packload' : 'sr.toast.packhave', vars: { n, s: PACK_R.length - n } }, render: true };
}
/** Rule PK-03: deletes the rules that carry the mark of the pack and nothing else. Administrator only. */
export function srPackDelete(c: SrCtx): SrOut {
  if (!roleHas(c.role, 'adm.signals')) return denied();
  const mine = srPackRules(c.rules); if (!mine.length) return { ok: false, toast: { key: 'sr.toast.packnone' }, logs: [], render: true };
  const ids = new Set(mine.map((r) => r.id)); for (let i = c.rules.length - 1; i >= 0; i--) if (ids.has((c.rules[i] as SrRule).id)) c.rules.splice(i, 1);
  return { ok: true, logs: [log(c, 'srpackdel', { n: mine.length })], toast: { key: 'sr.toast.packdel', vars: { n: mine.length } }, render: true };
}
/** The rules that use an entity scope, live or in their working copy and not archived: turning the entities off asks first while there is one (rule PK-09). */
export const srScopedRules = (rules: readonly SrRule[]): SrRule[] => rules.filter((r) => r.status !== 'archived' && (!!(r as { scope?: unknown }).scope || !!(r.rev as { scope?: unknown } | null)?.scope));
