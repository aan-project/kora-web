// Pure model of the prototype's preferences (the first prototype section 1: DEF, ovr, effPrefs, resolvedMode) and
// brand validation (setBrand). No React, no DOM, no storage: persistence lives in PrefsProvider via reactStorage.
import { KPI_LOOKS, STAT_LOOKS, type CardLook } from '../../design-system/tokens/cardLooks.ts';
import { BDEF, type Brand } from '../../design-system/tokens/palette.ts';
import { withDefaultLogos } from '../../design-system/tokens/koraLogo.ts';
import { contrastW, validHex } from '../../design-system/tokens/colorEngine.ts';

export type Mode = 'light' | 'dark' | 'system';
export type Lang = 'en' | 'id';
export type FontSizePref = 'small' | 'regular' | 'large';
export type SidebarPref = 'expanded' | 'collapsed' | 'auto';
export type TableSize = 'sm' | 'md' | 'lg';
/** The Row summary of the list tables (rule RSM-01): Off (default) or the side panel that holds the details and the actions of the row that was clicked. */
export const ROW_SUMMARY = ['off', 'panel'] as const;
export type RowSummaryPref = (typeof ROW_SUMMARY)[number];
/** The pages a person keeps open as tabs at the top of the screen (rule PT-01): Off (default) or On. */
export type PageTabsPref = 'off' | 'on';
/** The items of the panel of the shell and where each one is (rule PP-01, DS 2.71): the sidebar (default) or the toolbar at the top of the page. */
export const PANEL_ITEMS = ['search', 'lang', 'theme', 'notif', 'qa', 'profile'] as const;
export type PanelItem = (typeof PANEL_ITEMS)[number];
export type PanelPos = 'sidebar' | 'toolbar';
export type PanelItems = Record<PanelItem, PanelPos>;

/** The look of the number cards in each place (rule PP-05, DS 2.120): a place (slot) and the looks it can have, the first one is the default. The stat cards (`StatCards`) are in a list page, a detail page or elsewhere;
 *  the KPI cards (`KPI`) are at the top of a page or inside a card or a drawer. */
const STAT_IDS = STAT_LOOKS.map((l) => l.id), KPI_IDS = KPI_LOOKS.map((l) => l.id);   // the looks come from the registry of the Design System (WG-14)
export const CARD_SLOTS = {
  statList: STAT_IDS, statDetail: STAT_IDS, statOther: STAT_IDS,
  kpiPage: KPI_IDS, kpiCard: KPI_IDS,
  /** one card or separate cards: the cards of a row are each a card (default) or one card with dividers (`html[data-sg]`, `html[data-kg]`) */
  statGroup: ['separate', 'one'], kpiGroup: ['separate', 'one'],
} as const satisfies Record<string, readonly string[]>;
export type CardSlot = keyof typeof CARD_SLOTS;
export type CardVariants = Record<CardSlot, string>;
/** The two drawers of the number cards, Stat view and KPI view: the fields of each, the choice of one card or separate cards first (rule PP-05). */
export const CARD_VIEWS: Readonly<Record<'stat' | 'kpi', readonly CardSlot[]>> = { stat: ['statGroup', 'statList', 'statDetail', 'statOther'], kpi: ['kpiGroup', 'kpiPage', 'kpiCard'] };
/** The looks of a place, with their names: the options of the fields of the drawers. */
export const looksOf = (slot: CardSlot): readonly CardLook[] => (slot.startsWith('stat') ? STAT_LOOKS : KPI_LOOKS);
export const CARD_SLOT_IDS = Object.keys(CARD_SLOTS) as CardSlot[];
export const CARD_DEFAULTS: CardVariants = Object.fromEntries(CARD_SLOT_IDS.map((k) => [k, CARD_SLOTS[k][0]])) as CardVariants;
/** A stored choice is kept only when the slot exists and the look is one of its looks; anything else is the default. */
export const resolveCards = (raw: unknown): CardVariants => {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(CARD_SLOT_IDS.map((k) => [k, (CARD_SLOTS[k] as readonly string[]).includes(o[k] as string) ? o[k] : CARD_DEFAULTS[k]])) as CardVariants;
};

/** User overrides as stored (`ovr` in the prototype). Every field is optional. */
export interface PrefOverrides { mode?: Mode; fs?: FontSizePref; lang?: Lang; sidebar?: SidebarPref; table?: TableSize; rowSummary?: RowSummaryPref; pageTabs?: PageTabsPref; items?: Partial<Record<PanelItem, PanelPos>>; cards?: Partial<CardVariants>; [legacy: string]: unknown }
/** Effective preferences (`prefs` in the prototype). `mode` is never 'system' here and `sidebar` is never 'auto'. */
export interface Prefs { mode: 'light' | 'dark'; fs: FontSizePref; lang: Lang; sidebar: 'expanded' | 'collapsed'; table: TableSize; rowSummary: RowSummaryPref; pageTabs: PageTabsPref; items: PanelItems; cards: CardVariants }

export const DEF = { mode: 'light', fs: 'regular', lang: 'en', sidebar: 'expanded', table: 'md' } as const;

/** Reads stored overrides: non-objects become {}; the retired `density` key is dropped (prototype behaviour). */
export function sanitizeOverrides(raw: unknown): PrefOverrides {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const o = { ...(raw as PrefOverrides) };
  delete o.density;
  return o;
}

/** Same merge order as the prototype: DEF < brand defaults < user overrides, then normalise 'system' and 'auto'. */
export function effPrefs(brand: Brand, ovr: PrefOverrides, systemDark = false): Prefs {
  const p = Object.assign({}, DEF, { mode: brand.defaultMode, lang: brand.defaultLang }, ovr) as Record<string, unknown>;
  if (ovr.mode === 'system') p.mode = systemDark ? 'dark' : 'light';   // Auto of My preferences follows the device (PP-11)
  else if (p.mode === 'system') p.mode = brand.defaultMode;
  if (p.sidebar === 'auto') p.sidebar = 'expanded';
  const it = (ovr.items && typeof ovr.items === 'object' ? ovr.items : {}) as Partial<Record<PanelItem, PanelPos>>;
  p.items = Object.fromEntries(PANEL_ITEMS.map((k) => [k, it[k] === 'toolbar' ? 'toolbar' : 'sidebar']));
  p.cards = resolveCards(ovr.cards);
  p.rowSummary = ovr.rowSummary === 'panel' ? 'panel' : 'off';
  p.pageTabs = ovr.pageTabs === 'on' ? 'on' : 'off';
  return p as unknown as Prefs;
}

/** Stored brand: defaults + stored fields; three retired fonts fall back to the default font (prototype behaviour). */
export function normalizeBrand(stored: unknown): Brand {
  const b: Brand = Object.assign({}, BDEF, stored && typeof stored === 'object' ? (stored as Partial<Brand>) : {});
  if (['Source Sans 3', 'Fira Sans', 'Work Sans'].includes(b.font)) b.font = BDEF.font;
  return b;
}

export type BrandResult = { ok: true; brand: Brand } | { ok: false; error: 'invalid-brand-color' };

/** Port of setBrand's validation: primary must be a hex colour with contrast against white of at least 3, secondary a hex colour. */
export function applyBrandPatch(current: Brand, patch: Partial<Brand>): BrandResult {
  const n: Brand = Object.assign({}, current, patch);
  if (!validHex(n.primary) || contrastW(n.primary) < 3 || !validHex(n.secondary)) return { ok: false, error: 'invalid-brand-color' };
  return { ok: true, brand: n };
}

export const faviconSvg = (b: Brand): string =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="' + b.primary +
  '"/><text x="16" y="22" font-size="18" font-family="sans-serif" font-weight="700" text-anchor="middle" fill="#fff">' +
  b.appName.charAt(0).toUpperCase() + '</text></svg>';

export const faviconHref = (b: Brand): string => withDefaultLogos(b).favicon || 'data:image/svg+xml,' + encodeURIComponent(faviconSvg(b));

export const fontHref = (f: string): string =>
  'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(f).replace(/%20/g, '+') + ':wght@300;400;500;600;700&display=swap';
