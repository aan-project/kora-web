// Customer helpers shared by the detail pages (prototype riskL / riskScore).
import { translate, type Lang } from '../i18n';
import type { Customer } from './data/types.ts';

export const riskLabel = (risk: string, lang: Lang): string => translate(lang, 'risk.' + risk);
/** Demo risk score: profile base plus a small per-customer offset (prototype riskScore). `customers` = the full list (the offset uses the index). */
export const riskScore = (c: Customer, customers: readonly Customer[]): number => ({ Conservative: 30, Moderate: 55, Growth: 68, Aggressive: 80 }[c.risk] + (customers.indexOf(c) % 3) * 3);
