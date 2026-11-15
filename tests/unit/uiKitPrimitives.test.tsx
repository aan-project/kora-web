import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/ui-kit.primitives.json';
import { Alert } from '../../src/design-system/components/Alert';
import { Badge } from '../../src/design-system/components/Badge';
import { Chip } from '../../src/design-system/components/Chip';
import { Breadcrumb } from '../../src/design-system/components/Breadcrumb';
import { Button, LinkButton } from '../../src/design-system/components/Button';
import { Card, GroupTitle, PlainSection } from '../../src/design-system/components/Card';
import { IconTile, InfoTooltip } from '../../src/design-system/components/Hints';
import { Icon } from '../../src/design-system/components/Icon';
import { canon } from './helpers/canon';

/* HTML-string props of the prototype helpers (body/actions/extra/footer) are injected through a transparent <x-raw>. */
const raw = (html: unknown) => (html === undefined || html === '' ? undefined : createElement('x-raw', { dangerouslySetInnerHTML: { __html: String(html) } }));
type P = Record<string, unknown>;
const htmlProps = (p: P, keys: string[]): P => { const o: P = { ...p }; for (const k of keys) if (k in o) o[k] = raw(o[k]); return o; };
const strip = (p: P): P => { const { act: _a, data: _d, ...rest } = p; return rest; };

const RENDER: Record<string, (a: unknown[]) => ReactElement> = {
  Ic: ([name, solid]) => <Icon name={name as string} solid={solid as boolean | undefined} />,
  Button: ([p]) => <Button {...(strip(p as P) as object)} />,
  LinkBtn: ([p]) => <LinkButton {...(p as { href: string })} />,
  Badge: ([p]) => <Badge {...(p as { label: string; intent?: string })} icon="label" />,   // the prototype's soft pill is the one badge now (an icon is part of it)
  DotBadge: ([p]) => <Badge intent="neutral" {...(p as { label: string; intent?: string })} icon="circle" />,   // the prototype's status dot is the one badge now; canon.ts reduces both to label, intent and place
  Count: ([n]) => <Chip label={String(n)} />,   // the prototype's count `.cnt` is the static Chip now; canon.ts reduces both to the label
  Alert: ([p]) => <Alert {...(htmlProps(p as P, ['extra']) as { text: string })} />,
  Card: ([p]) => <Card {...(htmlProps(p as P, ['body', 'actions', 'footer']) as { title: string; body: never })} />,
  WoCard: ([p]) => <Card {...(htmlProps(p as P, ['body']) as { body: never })} />,   // the key is the name of the golden (prototype)
  GroupT: ([text, id]) => <GroupTitle text={text as string} id={id as string | undefined} />,
  Section: ([p]) => <PlainSection {...(htmlProps(p as P, ['body', 'actions']) as { title: string; body: never })} />,
  TipIcon: ([text, icon]) => <InfoTooltip text={text as string} icon={icon as string | undefined} />,
  LiIc: ([icon, intent]) => <IconTile icon={icon as string} intent={intent as string | undefined} />,
  Breadcrumb: ([items]) => <Breadcrumb items={items as [string, string][]} />,
};

describe('UI kit primitives equal the prototype helper output (golden)', () => {
  it('golden provenance: captured from the frozen oracle with the approved hash, no page errors', () => {
    expect(golden.meta.sha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(golden.meta.pageErrors).toEqual([]);
    expect(golden.cases.length).toBe(70);
  });
  it('every helper used by the golden has a React port', () => {
    expect([...new Set(golden.cases.map((c) => c.fn))].filter((f) => !(f in RENDER))).toEqual([]);
  });
  for (const c of golden.cases) {
    it(`${c.id}`, () => {
      const html = renderToStaticMarkup(RENDER[c.fn]!(c.args));
      expect(canon(html)).toBe(canon(c.html));
    });
  }
});
