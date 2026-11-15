// The frame of an add / edit form PAGE (rule DK-01; Marketing and Data & Integration): page head with the breadcrumb back to the list page, the steps when the form has several (DK-02), the card(s) with the fields and the footer
// (Cancel then Save, the primary last; rule DK-17: the title of a card is never the title of the page, and a form with several groups of fields is one card per group, the footer on the last), and the warning dialog when the person leaves with unsaved changes (DR-06). Made of existing parts only (PageHeader, Wizard, Card, Dialog); shared by the form pages of the features.
import { useState, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Card } from '../../design-system/components/Card';
import { DetailLayout } from '../../design-system/components/DetailLayout';
import { AnchorNav } from '../../design-system/components/AnchorNav';
import { Dialog } from '../../design-system/components/Modal';
import { Wizard, type Step } from '../../design-system/components/Wizard';

/** `leave` asks for confirmation when the form is dirty, else leaves at once. The footer receives it so that Cancel and the Back arrow behave the same. */
export interface FormShellProps { title: string; sub: string; /** the pages above this one, as [href, label]: Home is added in front, `crumb` is the leaf */ parents: readonly (readonly [string, string])[]; crumb: string; steps?: readonly Step[]; cur?: number; dirty: boolean; onLeave(): void; footer: (leave: () => void) => ReactNode; /** the title of the one card (a form of one group, or a state); it is never the page title (DK-17) */ cardTitle?: string; /** a form of several groups: one card per group, the footer on the last card */ groups?: readonly { title: string; body: ReactNode }[]; /** the key of a jump rail (AnchorNav) beside the groups: a numbered rail that scrolls to each group (a long form, rule DK-21) */ jump?: string; /** cards in the narrow column next to the groups (two columns: the criteria of the audience builder, its summary); on a narrow screen they come first */ aside?: ReactNode; asideSide?: 'left' | 'right'; children?: ReactNode }
export function FormShell({ title, sub, parents, crumb, steps, cur = 0, dirty, onLeave, footer, cardTitle, groups, jump, aside, asideSide = 'left', children }: FormShellProps) {
  const { t } = usePrefs(), [ask, setAsk] = useState(false);
  const leave = () => { if (dirty) setAsk(true); else onLeave(); };
  const cards = groups && jump ? <AnchorNav k={jump} groups={groups.map((g, i) => [g.title, <Card key={g.title} title={g.title} body={g.body} footer={i === groups.length - 1 ? footer(leave) : undefined} />] as const)} /> : groups ? groups.map((g, i) => <Card key={g.title} title={g.title} body={g.body} footer={i === groups.length - 1 ? footer(leave) : undefined} />) : <Card title={cardTitle ?? ''} body={children} footer={footer(leave)} />;
  return (
    <>
      <PageHeader crumbs={[['#/home', t('nav.home')], ...parents, ['#' + location.hash.replace(/^#/, ''), crumb]]} title={title} sub={sub} onBack={leave} backLabel={t('hdr.back')} />
      {steps ? <Wizard id="mf-steps" variant="numbered" steps={steps} cur={cur} aria={t('mf.aria')} readOnly /> : null}
      {aside ? <DetailLayout side={asideSide} panel={<div className="odside">{aside}</div>}>{cards}</DetailLayout> : cards}
      {ask ? <Dialog kind="warning" title={t('mf.leave.t')} text={t('mf.leave.d')} ok={{ label: t('mf.leave.b'), onClick: () => { setAsk(false); onLeave(); } }} cancel={{ label: t('mf.stay'), onClick: () => setAsk(false) }} onClose={() => setAsk(false)} /> : null}
    </>);
}
