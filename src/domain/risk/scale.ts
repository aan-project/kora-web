// Risk scale (rule RK-01): the risk profile of a customer and the risk level of a product are one number on a scale that is configuration, not code. The bank decides how many levels there are
// (banks in Indonesia use 3 to 6) and what they are called; the first scale of Kora has four. A customer and a product keep the NUMBER (1 = lowest); the name and the colour are read from the scale.
// In production the scale comes from the source system (KYC / suitability) through the mapping of Data & Integration; the demo keeps it here.
export interface RiskLevel { /** the name that is stored on a customer and used in rules, filters and the i18n key `risk.<key>` */ key: string; /** 1 = the lowest risk */ level: number; /** the Badge intent, chosen by the position on the scale */ intent: RiskIntent }
export type RiskIntent = 'info' | 'cyan' | 'success' | 'warning' | 'purple' | 'danger'

/** The scale of the demo: Conservative, Moderate, Growth, Aggressive (owner decision 2026-11-10). */
export const RISK_SCALE: readonly RiskLevel[] = [
  { key: 'Conservative', level: 1, intent: 'info' },
  { key: 'Moderate', level: 2, intent: 'success' },
  { key: 'Growth', level: 3, intent: 'warning' },
  { key: 'Aggressive', level: 4, intent: 'danger' },
];
/** The default colours of a scale of 3 to 6 levels, from the lowest: they are the intents the design system already has (no new colour); a bank with another count takes the row of its count. */
export const RISK_RAMP: Readonly<Record<number, readonly RiskIntent[]>> = {
  3: ['info', 'warning', 'danger'],
  4: ['info', 'success', 'warning', 'danger'],
  5: ['info', 'success', 'warning', 'purple', 'danger'],
  6: ['cyan', 'info', 'success', 'warning', 'purple', 'danger'],
};
/** The intent of each level of a scale with `n` levels (3 to 6); the ends of the ramp stay blue-ish (low) and red (high). */
export const riskRamp = (n: number): readonly RiskIntent[] => RISK_RAMP[Math.max(3, Math.min(6, Math.round(n)))]!;
export type RiskKey = 'Conservative' | 'Moderate' | 'Growth' | 'Aggressive';
export const RISK_KEYS: readonly RiskKey[] = RISK_SCALE.map((r) => r.key as RiskKey);
export const RISK_MAX = RISK_SCALE.length;
/** The level (1..N) of a risk name; 0 when the name is not on the scale. */
export const riskLevel = (key: string): number => RISK_SCALE.find((r) => r.key === key)?.level ?? 0;
/** The name of a level (1..N); '' for 0 (a product without a risk profile) or a level that is not on the scale. */
export const riskKeyOf = (level: number): string => RISK_SCALE.find((r) => r.level === level)?.key ?? '';
export const riskIntent = (key: string): RiskLevel['intent'] | undefined => RISK_SCALE.find((r) => r.key === key)?.intent;
/** A product fits a profile when its level is not higher than the level of the profile. A product without a level (0) always fits. */
export const riskFits = (productLevel: number, profile: string): boolean => !(productLevel > 0) || productLevel <= riskLevel(profile);
