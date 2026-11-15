// Shared by the Home schedule test and the sandbox check.
import { createSeed, TODAY } from '../../../src/domain/data';
import { TEAM } from '../../../src/domain/roles/roles';
import { actsOn, calDays, calNav, dotOf, greetKey, minutesOf, nextFree, reminders } from '../../../src/domain/home';
import { translate, type Lang } from '../../../src/i18n';

const S = createSeed();
export const myActsOf = (who: string) => (who === 'rm' ? S.ACTS.filter((a) => a.rm === 'Andi Wijaya') : who === 'sup' ? S.ACTS.filter((a) => TEAM.members.includes(a.rm as never)) : []);
export const clockMin = (h: number, mi: number) => minutesOf(new Date(2026, 9, 3, h, mi));
export const whoResult = (who: string, clock: number[][]) => {
  const acts = myActsOf(who), days = Array.from({ length: 45 }, (_, i) => { const d = new Date(TODAY + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i - 20); return d.toISOString().slice(0, 10); });
  return [
    { days, dots: days.map((s) => [s, dotOf(acts, s), actsOn(acts, s).map((a) => a.id)]), my: acts.map((a) => a.id) },
    clock.map(([h, mi]) => [h, mi, clockMin(h, mi), nextFree(acts, clockMin(h, mi)), greetKey(h)]),
  ];
};
export const railRows = (lang: Lang, h: number, mi: number) => {
  const S2 = createSeed(), r = reminders(myActsOf('rm'), S2.OPPS, S2.CUS, clockMin(h, mi), lang), t = (k: string) => translate(lang, k);
  return [[t('rem.up'), r.upSub], [t('rem.over'), r.overSub], [t('rem.free'), r.freeSub]];
};
export const calResults = (cases: number[][]) => cases.map(([y, m]) => [y, m, calDays({ y, m, sel: TODAY })]);
export const navResults = (cases: number[][]) => cases.map(([y, m, v]) => { const c = calNav({ y, m, sel: TODAY }, v); return [y, m, v, c.y, c.m]; });
