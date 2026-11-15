// The pages of Data & Integration (rule DI-10, owner decision 2026-11-02): each is a submenu of the sidebar group and has its own route `#/integration/<page>`.
// The page "entities" holds the switch of the entity pack, so it is reachable whatever the pack state (the pack gate of option A stays on the sixth source row, rule UI-09).
export const INT_PAGES = ['sources', 'signals', 'outbox', 'entities', 'routing'] as const;
export type IntPage = (typeof INT_PAGES)[number];
/** Permission a page asks for besides the route itself ('' = none). */
export const INT_PAGE_PERM: Readonly<Record<IntPage, string>> = { sources: '', signals: '', outbox: '', entities: 'adm.signals', routing: '' };
export const isIntPage = (s: string | undefined): s is IntPage => (INT_PAGES as readonly string[]).includes(s ?? '');

/** The add / edit form PAGES of Data & Integration (rule DK-01): `#/integration/<kind>/<param>`; each belongs to one of the pages above (it is where the person comes from and goes back to). */
export const INT_FORMS = { threshold: 'sources', route: 'routing', mapping: 'signals', stale: 'signals' } as const;
export type IntFormKind = keyof typeof INT_FORMS;
export interface IntForm { kind: IntFormKind; param: string; page: IntPage }
/** The form named by the id the route gives the page (`threshold/Core Banking`, `route/mf`, `mapping/WMS::WMS_AUM_DROP`, `stale`), or null. */
export const intFormOf = (id: string | undefined): IntForm | null => {
  const [k, ...r] = (id ?? '').split('/');
  return k && Object.prototype.hasOwnProperty.call(INT_FORMS, k) ? { kind: k as IntFormKind, param: r.join('/'), page: INT_FORMS[k as IntFormKind] } : null;
};

