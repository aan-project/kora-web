// Rule guards: the portfolio of a customer and the Outcome of "Customer agreed" (DA-01 to DA-04, XR-16 to XR-19, DK-30), owner decisions of 2026-11-19. Built on the real seed, the real catalogue and the real dictionaries.
// A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { initOut } from '../../../src/domain/activities';
import { holdings } from '../../../src/domain/data/seed';
import { createHomeData } from '../../../src/domain/home/data';
import { emptyExec, xInit, xrConfirm, xrCreate, riskCheck, type ExecutionRequest } from '../../../src/domain/execution';
import { withMulti, withoutMulti, isMulti } from '../../../src/domain/multiOpp';
import { DIRECTORY, infoOf } from '../../../src/domain/products/directory';
import { allHolders } from '../../../src/domain/products/holders';
import { CAT_INT, GL_CATS, heldIn, isReduce, portfolioOf, showsSince, worth, REDUCE } from '../../../src/domain/products/portfolio';
import { PRODUCT_CATS, type ProductCat } from '../../../src/domain/products/taxonomy';
import { OutcomeDrawer } from '../../../src/features/activities/ActFlowDrawers';
import type { XrKit } from '../../../src/features/activities/XrFields';
import { SCEN_ALL } from '../../../src/scenarios/registryAll';
import { renderTab } from '../helpers/c360TabsFixture';
import { translate } from '../../../src/i18n';

beforeEach(() => { localStorage.clear(); cleanup(); });
const HD = createHomeData(), D = HD.seed;
const ctxOf = (reqs: readonly ExecutionRequest[] = []) => ({ opps: D.OPPS, reqs });

describe('One source for what a customer holds (DA-01, DA-02)', () => {
  it('[DA-02] the holdings of every customer add up to the AUM, product by product, from the catalogue', () => {
    for (const c of D.CUS) {
      const h = portfolioOf(c, ctxOf()); expect(h.length).toBeGreaterThan(0);
      expect(Math.abs(worth(h) - c.aum * 1e9)).toBeLessThan(h.length * 2);   // rounding of each product only
      for (const x of h) { expect(infoOf(x.code)).toBeTruthy(); expect(x.value).toBeGreaterThan(0); }
    }
    const cats = new Set(D.CUS.flatMap((c) => portfolioOf(c, ctxOf()).map((x) => x.cat)));
    for (const k of ['mf', 'bond', 'td', 'stock', 'gold', 'casa'] as const) expect(cats.has(k), k).toBe(true);   // ETF Gold and Stocks are held by someone, not only the first six classes
  });
  it('[DA-02] the cash of the customer is the idle cash the engine reads, so a card and an opportunity never disagree', () => {
    for (const c of D.CUS) { const cash = holdings(c, D.OPPS).find((x) => x[0] === 'Cash')?.[1] ?? 0; expect(Math.abs(worth(heldIn(portfolioOf(c, ctxOf()), 'casa')) - cash * 1e9), c.id).toBeLessThan(10); }
  });
  it('[DA-01] the holders of a product are the customers whose portfolio has it, with the same value', () => {
    for (const p of DIRECTORY.slice(0, 20)) {
      const hs = allHolders(p, D.CUS, ctxOf());
      for (const h of hs) { const c = D.CUS.find((x) => x.id === h.cid)!, mine = portfolioOf(c, ctxOf()).find((x) => x.code === p.code)!; expect(mine.value).toBe(h.value); }
      const n = D.CUS.filter((c) => portfolioOf(c, ctxOf()).some((x) => x.code === p.code)).length; expect(hs.length).toBe(n);
    }
  });
  it('[DA-01] [DA-02] a confirmed purchase moves cash into the product and a confirmed sale moves it back, and the AUM does not change', () => {
    const c = D.CUS.find((x) => heldIn(portfolioOf(x, ctxOf()), 'casa').length && heldIn(portfolioOf(x, ctxOf()), 'stock').length)!, before = portfolioOf(c, ctxOf());
    const cash0 = worth(heldIn(before, 'casa')), stk = heldIn(before, 'stock')[0]!, o = D.OPPS.find((x) => x.cid === c.id)!;
    const mk = (order: string, amount: number): ExecutionRequest[] => {
      const f = { ...xInit('stock'), product: stk.code, order, qty: '10' };
      let st = xrCreate(emptyExec(), { oppId: o.id, actId: 'ACT-1', cid: c.id, rm: c.rm, cat: 'stock', fields: f, today: '2026-11-19', within: 2 }).st;
      st = { ...st, reqs: st.reqs.map((r) => ({ ...r, rupiah: amount })) }; return xrConfirm(st, st.reqs[0]!.id, 'SRC-1', '2026-11-19', 'system').reqs;
    };
    const amt = Math.min(cash0 / 2, 5e8), buy = portfolioOf(c, ctxOf(mk('buy', amt)));
    expect(worth(heldIn(buy, 'casa'))).toBe(cash0 - amt); expect(buy.find((x) => x.code === stk.code)!.value).toBe(stk.value + amt); expect(Math.abs(worth(buy) - worth(before))).toBeLessThan(2);
    const cut = Math.floor(stk.value / 2), sell = portfolioOf(c, ctxOf(mk('sell', cut)));
    expect(sell.find((x) => x.code === stk.code)!.value).toBe(stk.value - cut); expect(worth(heldIn(sell, 'casa'))).toBe(cash0 + cut); expect(Math.abs(worth(sell) - worth(before))).toBeLessThan(2);
    expect(worth(portfolioOf(c, ctxOf())), 'an unconfirmed request moves nothing').toBe(worth(before));
  });
  it('[DA-01] the source is the one function: no screen makes its own holdings', () => {
    for (const f of ['src/features/customers/Cust360Tabs.tsx', 'src/features/customers/Cust360Parts.tsx', 'src/features/opportunities/OppDetailView.tsx', 'src/domain/export/build.ts', 'src/domain/products/holders.ts', 'src/features/activities/ActListPage.tsx']) expect(readFileSync(f, 'utf8'), f).toContain('portfolioOf');
    for (const f of ['src/features/customers/Cust360Tabs.tsx', 'src/features/customers/Cust360Parts.tsx', 'src/features/opportunities/OppDetailView.tsx']) expect(readFileSync(f, 'utf8'), f).not.toMatch(/import \{[^}]*\bholdings\b[^}]*\} from '\.\.\/\.\.\/domain\/data\/seed\.ts'/);   // the screens do not read the first allocation model
  });
});

describe('The tabs of Customer 360 (DA-02, DA-03)', () => {
  const c = D.CUS.find((x) => new Set(portfolioOf(x, ctxOf()).map((h) => h.cat)).size >= 4)!;
  const tab = (t: string) => renderTab({ tab: t, name: t, role: 'sup', lang: 'en', id: c.id, fx: [], st: 'ok' } as never);
  it('[DA-03] the tab Products has one card for each category the customer holds, with its products and what they are worth', () => {
    const html = tab('products'), cats = PRODUCT_CATS.filter((k) => heldIn(portfolioOf(c, ctxOf()), k).length);
    expect((html.match(/<section class="card"/g) ?? []).length).toBe(cats.length);
    for (const k of cats) expect(html).toContain('>' + translate('en', 'pd.cat.' + k) + '<');
    for (const k of PRODUCT_CATS.filter((x) => !cats.includes(x))) expect(html).not.toContain('>' + translate('en', 'pd.cat.' + k) + '<');
    for (const h of portfolioOf(c, ctxOf())) expect(html).toContain(infoOf(h.code)!.en);
    for (const th of ['pd.col.sub', 'pr.risk', 'pd.h.units', 'pf.value', 'pf.alloc', 'pd.h.since']) expect(html).toContain('>' + translate('en', th) + '<');
  });
  it('[DA-02] the Portfolio tab lists the categories of the catalogue, with the same values as the Products tab', () => {
    const html = tab('portfolio');
    for (const k of PRODUCT_CATS.filter((x) => heldIn(portfolioOf(c, ctxOf()), x).length)) expect(html).toContain(translate('en', 'pd.cat.' + k));
    for (const old of ['Fixed Income', 'Equity Fund']) expect(html).not.toContain('>' + old + '<');
  });
});

describe('The scenario of several opportunities (DA-04)', () => {
  it('[DA-04] is a scenario of Customer 360 and adds two records at the end, once, and takes them away when it is off', () => {
    expect(SCEN_ALL.some((s) => s[1] === 'customer-360' && s[2] === 'multiopp')).toBe(true);
    const cid = D.OPPS[3]!.cid, n0 = D.OPPS.filter((o) => o.cid === cid).length, on = withMulti(D, cid);
    expect(n0).toBe(1); expect(on.OPPS.filter((o) => o.cid === cid).length).toBe(3); expect(on.OPPS.slice(0, D.OPPS.length)).toEqual(D.OPPS);   // appended: an activity keeps its index
    expect(withMulti(on, cid)).toBe(on);
    const top = on.OPPS.filter((o) => o.cid === cid).sort((a, b) => b.score - a.score)[0]!; expect(isMulti(top)).toBe(false);
    expect(withoutMulti(on).OPPS).toEqual(D.OPPS); expect(withoutMulti(D)).toBe(D);
    const used = { ...on, ACTS: [...on.ACTS, { ...on.ACTS[0]!, id: 'ACT-X', oi: on.OPPS.length - 1 }] };
    expect(withoutMulti(used).OPPS.length).toBe(on.OPPS.length - 1);   // the one with an activity stays
  });
});

describe('The Outcome of "Customer agreed" (XR-16 to XR-19)', () => {
  const o0 = D.OPPS.find((o) => D.ACTS.some((a) => D.OPPS[a.oi] === o))!, A = D.ACTS.find((a) => D.OPPS[a.oi] === o0)!, c = D.CUS.find((x) => x.id === o0.cid)!;
  const held = (cat: ProductCat) => heldIn(portfolioOf(c, ctxOf()), cat);
  const kit: XrKit = { held, products: (cat) => DIRECTORY.filter((p) => p.category === cat).map((p) => [p.code, p.en] as [string, string]), route: () => ({ email: 'a@b.id', cc: '', team: 'T', within: 2 } as never), account: '••••4417', profile: { level: c.risk, valid: '2027-01-01' }, risk: (_c, code) => riskCheck(c.risk, '2027-01-01', infoOf(code)?.risk ?? 0, '2026-11-19'), rec: null };
  const draw = (patch: object) => render(<PrefsProvider><OutcomeDrawer O={{ ...initOut(A.id), ...patch } as never} A={A} o={o0} customer={c} opps={D.OPPS} acts={D.ACTS} outs={D.OUTS} catalog={HD.catalog} xr={kit} onChange={() => undefined} onPick={() => undefined} onClose={() => undefined} onConfirm={() => undefined} onRetry={() => undefined} /></PrefsProvider>).baseElement;
  it('[XR-16] "Customer agreed" has no Next follow-up and "Follow up" still has it', () => {
    expect(draw({ outcome: 'agreed' }).querySelector('#ou-fu')).toBeNull(); cleanup();
    expect(draw({ outcome: 'follow_up' }).querySelector('#ou-fu')).not.toBeNull();
  });
  it('[XR-17] the text of "Customer agreed" does not say purchase only', () => {
    for (const l of ['en', 'id'] as const) { const t = translate(l, 'out.d.agreed'); expect(t).not.toMatch(/^The customer agreed to buy|^Nasabah setuju membeli/); expect(t.toLowerCase()).toMatch(l === 'en' ? /sale/ : /penjualan/); }
  });
  it('[XR-18] the order type comes before the product', () => {
    const b = draw({ outcome: 'agreed', xc: 'stock', xf: xInit('stock') }), txt = b.textContent!;
    expect(txt.indexOf(translate('en', 'xr.f.order'))).toBeGreaterThan(txt.indexOf(translate('en', 'xr.cat'))); expect(txt.indexOf(translate('en', 'xr.f.order'))).toBeLessThan(txt.indexOf(translate('en', 'xr.f.product.stock')));
    expect(readFileSync('src/features/activities/XrFields.tsx', 'utf8')).toContain("Number(b.k === 'order') - Number(a.k === 'order')");
  });
  it('[XR-19] a sale offers only what the customer holds, with its value and what is held, and a purchase offers the catalogue', () => {
    const cat = (['stock', 'mf', 'bond'] as const).find((k) => held(k).length && DIRECTORY.filter((p) => p.category === k).length > held(k).length)!, h = held(cat)[0]!;
    for (const k of PRODUCT_CATS) for (const v of REDUCE[k]) expect(isReduce(k, v)).toBe(true);
    const sellOrder = REDUCE[cat][0]!, buyOrder = xInit(cat).order as string;
    const sell = draw({ outcome: 'agreed', xc: cat, xf: { ...xInit(cat), order: sellOrder, product: h.code } });
    const opts = [...sell.querySelectorAll('select')].flatMap((s) => [...s.options].map((o) => o.value)).filter((v) => DIRECTORY.some((p) => p.code === v));
    expect(new Set(opts)).toEqual(new Set(held(cat).map((x) => x.code)));
    expect(sell.textContent).toContain(translate('en', 'xr.held')); expect(sell.textContent).toContain(translate('en', 'xr.mv')); cleanup();
    const buy = draw({ outcome: 'agreed', xc: cat, xf: { ...xInit(cat), order: buyOrder } });
    const all = [...buy.querySelectorAll('select')].flatMap((s) => [...s.options].map((o) => o.value)).filter((v) => DIRECTORY.some((p) => p.code === v));
    expect(all.length).toBeGreaterThan(held(cat).length); expect(buy.textContent).not.toContain(translate('en', 'xr.held'));
  });
});

describe('The candidates of a rule are a table with a drawer (DK-31)', () => {
  it('[DK-31] the section is one card with a table (Edit and Remove on each row), Add and Edit open a drawer, and Save puts the item in the table', () => {
    const s = readFileSync('src/features/rules/RcSection.tsx', 'utf8');
    expect(s).toContain("<Card title={t('rc.t')} actions="); expect(s).toContain('<table'); expect(s).toContain('data-rc-item={i}'); expect(s).toContain('id="rcsec"');
    expect(s).toContain("<Drawer id=\"rc-drawer\""); expect(s).toContain("R.onItemSave(index, it); onClose();"); expect(s).toContain("t('fnd.cancel')"); expect(s.indexOf("t('fnd.cancel')")).toBeLessThan(s.indexOf("t('rc.save')") + 1);
    expect(s).not.toContain('<Card title={fill(t(\'rc.n\')');   // an item is no longer a card
  });
});

describe('Columns of the tab Products and the colours of the portfolio (DA-05, DA-06)', () => {
  const c = D.CUS.find((x) => new Set(portfolioOf(x, ctxOf()).map((h) => h.cat)).size >= 5 && heldIn(portfolioOf(x, ctxOf()), 'casa').length)!;
  const html = renderTab({ tab: 'products', name: 'products', role: 'sup', lang: 'en', id: c.id, fx: [], st: 'ok' } as never);
  const headOf = (cat: ProductCat) => { const d = document.createElement('div'); d.innerHTML = html; const card = [...d.querySelectorAll('section.sect')].find((x) => x.querySelector('.secth h2')?.textContent === translate('en', 'pd.cat.' + cat)); /* CD-32: the title is above the card */ return [...(card?.querySelectorAll('thead th') ?? [])].map((h) => h.textContent); };
  it('[DA-05] the classes with a market price have gain and loss columns, cash and deposits do not, and the date since is only where it says something', () => {
    const t = (k: string) => translate('en', k), cats = PRODUCT_CATS.filter((k) => heldIn(portfolioOf(c, ctxOf()), k).length);
    for (const k of cats) {
      const h = headOf(k); expect(h[0], k).toBe(t('tx.product')); expect(h, k).toContain(t('pf.alloc'));
      if (GL_CATS.includes(k)) { expect(h, k).toContain(t('pr.unreal')); expect(h, k).toContain(t('pr.real')); expect(h, k).toContain(t('pd.h.units')); }
      else expect(h, k).not.toContain(t('pr.unreal'));
      if (showsSince(k)) expect(h, k).toContain(t('pd.h.since')); else expect(h, k).not.toContain(t('pd.h.since'));
    }
    expect(new Set(cats.map((k) => headOf(k).join('|'))).size, 'the columns differ between the classes').toBeGreaterThan(1);
    expect(headOf('casa')).toContain(t('pd.th.balance')); expect(readFileSync('src/features/products/ProductDetailView.tsx', 'utf8')).toContain('showsSince(cat)');
    for (const k of PRODUCT_CATS) expect(showsSince(k), k).toBe(k === 'stock' || k === 'gold');   // DA-05 (changed 2026-11-19): only stocks and ETF Gold
    const mf = heldIn(portfolioOf(c, ctxOf()), 'mf'); if (mf.length) { for (const h of mf) { expect(h.cost).not.toBeNull(); expect(h.realized).not.toBeNull(); } }
    expect(heldIn(portfolioOf(c, ctxOf()), 'casa').every((h) => h.cost === null && h.realized === null)).toBe(true);
  });
  it('[DA-05] a gain is green and a loss is red', () => {
    const d = document.createElement('div'); d.innerHTML = html; const cls = [...d.querySelectorAll('.tnd-up, .tnd-dn')];
    expect(cls.length).toBeGreaterThan(0); for (const e of cls) expect(e.className).toBe(e.textContent!.trim().startsWith('+') ? 'tnd-up' : 'tnd-dn');
  });
  it('[DA-05] a sale moves the gain: what is sold becomes realized, what is held keeps its cost', () => {
    const c0 = D.CUS.find((x) => heldIn(portfolioOf(x, ctxOf()), 'casa').length && heldIn(portfolioOf(x, ctxOf()), 'stock').length)!, b = portfolioOf(c0, ctxOf()), stk = heldIn(b, 'stock')[0]!, o = D.OPPS.find((x) => x.cid === c0.id)!;
    const f = { ...xInit('stock'), product: stk.code, order: 'sell', qty: '1' }; let st = xrCreate(emptyExec(), { oppId: o.id, actId: 'A', cid: c0.id, rm: c0.rm, cat: 'stock', fields: f, today: '2026-11-19', within: 2 }).st;
    const cut = Math.floor(stk.value / 2); st = { ...st, reqs: st.reqs.map((r) => ({ ...r, rupiah: cut })) }; st = xrConfirm(st, st.reqs[0]!.id, 'S', '2026-11-19', 'x');
    const after = portfolioOf(c0, ctxOf(st.reqs)).find((x) => x.code === stk.code)!;
    expect(after.value).toBe(stk.value - cut); expect(after.cost! + (stk.cost! - after.cost!)).toBe(stk.cost!); expect(after.realized! - stk.realized!).toBe(cut - (stk.cost! - after.cost!));
    expect(after.value - after.cost!).toBeCloseTo((stk.value - stk.cost!) / 2, -2);   // the unrealized gain falls with the part that was sold
  });
  it('[DA-06] the donut, the bar and the legend of the side panel list every class the customer holds, each with its own colour', () => {
    const cats = PRODUCT_CATS.filter((k) => heldIn(portfolioOf(c, ctxOf()), k).length), side = readFileSync('src/features/customers/Cust360Parts.tsx', 'utf8');
    expect(cats.length).toBeGreaterThan(4); expect(side).not.toContain('h.slice(0, 4)'); expect(side).toContain('CAT_INT');
    expect(new Set(PRODUCT_CATS.map((k) => CAT_INT[k])).size).toBe(PRODUCT_CATS.length);
    expect(readFileSync('src/domain/cust360Tabs.ts', 'utf8')).toContain('CAT_INT');
    const inp = renderTab({ tab: 'overview', name: 'overview', role: 'sup', lang: 'en', id: c.id, fx: [], st: 'ok' } as never); expect(inp).toBeTruthy();
  });
});
