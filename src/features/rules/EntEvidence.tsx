// The evidence of an instance of a rule with a scope (rules UI-07, UI-08, owner decision 2026-10-29, P6c stage 3): the kind and the id, the values the rule read with their labels, the related record of each block and the branches of the
// group "Any of" that held. Built from the design-system DR rows; used by the result drawer and by the Opportunity Detail. Rendered only for an instance (a customer rule has none).
import { dots } from '../../design-system/components/DotText';
import { DotText } from '../../design-system/components/DotText';
import { Fragment } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { DetailRow } from '../../design-system/components/Card';
import { relDef } from '../../domain/features/scope.ts';
import { srEntLabel, srEntVal } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';

type V = Record<string, string | number | boolean | null>;
export interface EntEv {
  kind: string; id: string; v: V; na?: Record<string, string>;
  blocks: { id: string; rel: string; st: string; to?: string; rid?: string; v?: V; na?: Record<string, string>; why?: string }[];
  any?: { passed: string[]; branches: { id: string; lv: string; rel?: string; st: string; to?: string; rid?: string; v?: V; na?: Record<string, string>; why?: string }[] };
}
const cause = (t: (k: string) => string, w: string): string => { const k = 'sr.rn.x.' + w; const x = t(k); return x === k ? t(w === 'stale' ? 'sr.rn.stale' : w === 'history' ? 'sr.rn.hist' : 'sr.rn.miss') : x; };

export function EntEvidence({ ev }: { ev: EntEv }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const vals = (kind: string, v: V, na?: Record<string, string>) => Object.keys(v).map((f, i) => <Fragment key={f}>{i ? dots(' · ') : ''}<span className="mut">{srEntLabel(kind, f, lang)}: </span>{v[f] == null ? <span>— ({cause(t, na?.[f] ?? 'missing')})</span> : <span>{srEntVal(kind, f, v[f], lang)}</span>}</Fragment>);
  const st = (s: string): string => t('sr.res.ent.b.' + s);
  return <div className="sbent" data-ent-ev={ev.id}>
    <DetailRow label={t('sr.ent.t')}><span className="fw6">{t('sr.sc.k.' + ev.kind)}</span> <span className="mut">{ev.id}</span></DetailRow>
    {Object.keys(ev.v).length ? <DetailRow label={t('sr.ent.vals')}>{vals(ev.kind, ev.v, ev.na)}</DetailRow> : null}
    {ev.blocks.map((b) => { const to = b.to ?? relDef(ev.kind, b.rel)?.to ?? ev.kind; return <DetailRow key={b.id} label={t('sr.sc.r.' + b.rel)}>{b.rid ? <><span className="fw6">{b.rid}</span> {b.v ? <>{vals(to, b.v, b.na)}</> : null}</> : <span className="mut">{b.st === 'na' ? cause(t, b.why ?? 'missing') : st(b.st)}</span>}</DetailRow>; })}
    {ev.any ? <DetailRow label={t('sr.ent.any')}>{ev.any.branches.map((b, i) => { const to = b.lv === 'block' ? b.to ?? relDef(ev.kind, b.rel ?? '')?.to ?? ev.kind : ev.kind;
      return <Fragment key={b.id}>{i ? <br /> : null}<span className="fw6">{fill(t('sr.sc.any.n'), { n: i + 1 })}</span> <span className="mut">{b.lv === 'block' ? t('sr.sc.r.' + b.rel) : t('sr.sc.l.' + b.lv)}</span>{': '}{st(b.st)}{b.st === 'na' ? ' (' + cause(t, b.why ?? 'missing') + ')' : ''}{b.rid && b.v ? <><DotText> · <span className="fw6">{b.rid}</span> {vals(to, b.v, b.na)}</DotText></> : null}</Fragment>; })}</DetailRow> : null}
  </div>;
}

/** The fields of an instance for the text "Why?": the fields the rule read on the instance by their id, and those of a block by `relation_field` (rule UI-08, the same keys as the dry run). */
export function entWhyF(ev: EntEv): Record<string, { k: string; f: string; v: string | number | boolean | null }> {
  const o: Record<string, { k: string; f: string; v: string | number | boolean | null }> = {};
  Object.keys(ev.v).forEach((f) => { o[f] = { k: ev.kind, f, v: ev.v[f] ?? null }; });
  const add = (rel: string, to: string, v?: V): void => { Object.keys(v ?? {}).forEach((f) => { o[rel + '_' + f] ??= { k: to, f, v: (v as V)[f] ?? null }; }); };
  ev.blocks.forEach((b) => add(b.rel, b.to ?? relDef(ev.kind, b.rel)?.to ?? ev.kind, b.v));
  (ev.any?.branches ?? []).forEach((b) => { if (b.lv === 'block' && b.rel && b.st === 'pass') add(b.rel, b.to ?? relDef(ev.kind, b.rel)?.to ?? ev.kind, b.v); });
  return o;
}
