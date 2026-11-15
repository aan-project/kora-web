import { createElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/ui-kit.nav.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { Accordion } from '../../src/design-system/components/Accordion';
import { Drawer } from '../../src/design-system/components/Drawer';
import { Dialog, Modal, DialogCard } from '../../src/design-system/components/Modal';
import { Pagination } from '../../src/design-system/components/Pagination';
import { SegmentedControl } from '../../src/design-system/components/SegmentedControl';
import { Wizard } from '../../src/design-system/components/Wizard';
import { DrawerTabs, Tabs } from '../../src/design-system/components/Tabs';
import { canon } from './helpers/canon';

/* eslint-disable @typescript-eslint/no-explicit-any */
const raw = (html: unknown): ReactNode => (html === undefined || html === '' ? undefined : createElement('x-raw', { dangerouslySetInnerHTML: { __html: String(html) } }));
type P = Record<string, any>;
/** Prototype `act`/`data` strings are replaced by handlers; `g`/`cancel` (act names) have no React counterpart. */
const strip = (p: P, keys: string[]): any => { const o = { ...p }; for (const k of keys) delete o[k]; return o; };
const act = (a: P | null | undefined): any => (a ? strip(a, ['act', 'data']) : a);

const RENDER: Record<string, (a: any[]) => ReactElement> = {
  Tabs: ([p]) => <Tabs {...strip(p, ['g'])} items={p.items} />,
  DrawerTabs: ([p]) => <DrawerTabs {...strip(p, ['g'])} items={p.items} />,
  Pagination: ([P, size, T]) => <Pagination total={P.all.length} start={P.start} shown={P.rows.length} pages={P.pages} page={T.page} rpp={T.rpp} size={size} />,
  CollapseCard: ([p]) => <Accordion {...strip(p, ['body', 'badge'])} badge={raw(p.badge)}>{raw(p.body)}</Accordion>,   // the badge arrives as an HTML string: it is injected as markup like the body (as a text it only matched the golden by chance)
  StepNav: ([p]) => <Wizard {...strip(p, ['act'])} steps={p.steps} />,
  SegToggle: ([p]) => <SegmentedControl {...strip(p, ['act', 'data'])} items={p.items} />,
  ModalCard: ([p]) => <DialogCard {...strip(p, ['body', 'footer'])} title={p.title} body={raw(p.body)} footer={raw(p.footer)} />,
  Modal: ([p]) => <Modal {...strip(p, ['body', 'footer', 'cancel'])} title={p.title} body={raw(p.body)} footer={raw(p.footer)} />,
  DialogTpl: ([kind, o = {}]) => {
    const { ok, cancel, alt, scrim: _s, body, ...rest } = o as P;
    return <Dialog kind={kind} {...rest} body={raw(body)} {...(ok === null ? { ok: null } : ok ? { ok: act(ok) } : {})} {...(cancel === null ? { cancel: null } : cancel ? { cancel: act(cancel) } : {})} {...(alt ? { alt: act(alt) } : {})} />;
  },
  Drawer: ([p]) => <Drawer {...strip(p, ['body', 'footer'])} title={p.title} footer={raw(p.footer)} onClose={() => {}}>{raw(p.body)}</Drawer>,
};

beforeEach(() => { localStorage.clear(); });

describe('navigation / overlay components equal the prototype helper output (golden)', () => {
  it('golden provenance and port coverage', () => {
    expect(golden.meta.sha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(golden.meta.pageErrors).toEqual([]);
    expect(golden.cases.length).toBe(84);
    expect([...new Set(golden.cases.map((c) => c.fn))].filter((f) => !(f in RENDER))).toEqual([]);
  });
  for (const c of golden.cases) {
    it(c.id, () => {
      const lang = (c as { lang?: string }).lang ?? 'en';
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
      const html = renderToStaticMarkup(<PrefsProvider>{RENDER[c.fn]!(c.args as any[])}</PrefsProvider>);
      expect(canon(html)).toBe(canon(c.html));
    });
  }
});
