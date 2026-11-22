// Money text of a minimum stored in billions (used by the Analytics team table). The customer summary sheet of rule SH-01 was replaced by the briefing (src/domain/briefing) on 2026-11-23.
import type { Lang } from '../../i18n';

/** Rp amount from a minimum stored in billions: "Rp 100.000" (Indonesian) or "Rp100,000" (English). */
export const sheetMoney = (b: number, lang: Lang): string => 'Rp' + (lang === 'id' ? ' ' : '') + Math.round(b * 1e9).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US');
