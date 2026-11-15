// Shared by the Admin Home test and the sandbox check: renders the Admin Home the way the golden was captured (fixed clock 10:15, Fikri Ramadhan).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider, usePrefs } from '../../../src/app/providers/PrefsProvider';
import { Card } from '../../../src/design-system/components/Card';
import { BDEF, type Brand } from '../../../src/design-system/tokens/palette';
import { createSeed } from '../../../src/domain/data';
import { defaultUsers, type AdmInputs } from '../../../src/domain/home/admHome';
import { createCatalog } from '../../../src/domain/rx/catalog';
import { RXW_DEF } from '../../../src/domain/rx/weights';
import { AdmHome, AdmRail } from '../../../src/features/home/AdmHome';
import { RoleHero, StateErr } from '../../../src/features/home/HomeParts';

const HOUR = 10, ME = 'Fikri Ramadhan', D = createSeed();
const BR: Partial<Brand> = { appName: 'Bank Demo', primary: '#AA3311', secondary: '#00AA77', font: 'Inter', defaultMode: 'dark', defaultLang: 'id' };
/** Configuration of a golden case: the oracle changed its brand / directory / catalogue / weights before capturing; the same change is made here. */
export function admInputs(name: string): AdmInputs {
  const brand: Brand = { ...BDEF }, users = defaultUsers().map((u) => [...u] as unknown as ReturnType<typeof defaultUsers>[number]), catalog = createCatalog(), weights = { ...RXW_DEF };
  if (name === 'brand' || name === 'allok') Object.assign(brand, BR);
  if (name === 'logos' || name === 'allok') Object.assign(brand, { logoLight: 'data:x', logoDark: 'data:y' });
  if (name === 'fav' || name === 'allok') brand.favicon = 'data:z';
  if (name === 'adminoff') users.forEach((u) => { if (u[1] === 'adm') (u as unknown as string[])[3] = 'inactive'; });
  if (name === 'inactive') { (users[1] as unknown as string[])[3] = 'inactive'; (users[2] as unknown as string[])[3] = 'inactive'; }
  if (name === 'noteam') (users[0] as unknown as string[])[2] = '';
  if (name === 'rxw') weights.needs = 40;
  if (name === 'unav') { catalog[0].avail = false; catalog[2].avail = false; }
  return { brand, users, catalog, weights };
}
function RoleData() { const { t } = usePrefs(); return <><RoleHero name={ME} hour={HOUR} roleKey="adm" /><Card title={t('rd.t')} body={<StateErr code="error" size="lg" />} /></>; }
export function renderAdm(name: string, lang: 'en' | 'id', fx: string[]): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
  const flags = Object.fromEntries(fx.map((f) => [f, true])) as Record<string, boolean>, inputs = admInputs(name);
  const el = flags.roledata ? <RoleData /> : <AdmHome name={ME} hour={HOUR} lang={lang} inputs={inputs} data={D} flags={flags} rail={<AdmRail inputs={inputs} data={D} flags={flags} />} />;
  return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>);
}
