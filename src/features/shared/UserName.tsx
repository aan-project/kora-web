// UserName and CustomerName (rules UN-01 and UN-02, owner decision 2026-10-25): wherever the name of a user or of a customer is shown, this is the name. It is the trigger of the profile card: it can be
// hovered, focused with the keyboard and tapped, and it has no text decoration. It inherits the font of the text around it. The card shows only what the viewer may see (domain/roles/profile.ts).
import { Fragment, type ReactNode } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { useSessionOptional } from '../../app/providers/SessionProvider';
import { usePrefsOptional } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { badgeFor, badgeProps } from '../../domain/badgeIcons';
import { ProfileCard, type ProfileCardData } from '../../design-system/components/ProfileCard';
import { loadUsersCached } from '../../domain/admin/usersState.ts';
import { createSeed } from '../../domain/data/seed.ts';
import type { Customer } from '../../domain/data/types.ts';
import { idr } from '../../domain/data/format.ts';
import { customerFields, profileFields } from '../../domain/roles/profile.ts';
import { DIRECTORY, ISSUERS, type ProductInfo } from '../../domain/products/directory.ts';
import { certItems } from '../../domain/certs/certs.ts';
import { dfmt } from '../../domain/data/format.ts';
import { riskKeyOf } from '../../domain/risk/scale.ts';
import { productLogo } from '../products/issuerLogo';
import { inScope } from '../../domain/roles/access.ts';
import { ROLES } from '../../domain/roles/roles.ts';
import { srActor } from '../../domain/rules/workflow.ts';
import { translate, type Lang } from '../../i18n';

type Row = readonly [string, ReactNode];
let seedCus: readonly Customer[] | null = null;
const seedCustomers = (): readonly Customer[] => (seedCus ??= createSeed().CUS);

/** Who is looking: the role and the name of the demo user of that role (the role switcher changes the role, not the signed-in name). */
export function useViewer(): { role: import('../../domain/roles/roles.ts').RoleKey; name: string } {
  const S = useSessionOptional(), role = S?.role ?? 'rm';
  return { role, name: srActor(loadUsersCached(), role, S?.sess?.name ?? '') };
}

/** The card data of an internal user for the viewer (PC-01). */
export function useUserCard(name: string, role?: string): ProfileCardData | null {
  const p = usePrefsOptional(), t = (k: string) => (p ? p.t(k) : translate('en', k)), viewer = useViewer(), users = loadUsersCached();
  if (!name || !(users.some((u) => u[0] === name) || (role && role in ROLES))) return null;
  const f = profileFields({ name, role }, users, viewer);
  if (f.system) return { name: '', system: true };
  const rows: Row[] = [];
  if (f.nik) rows.push([t('pc.nik'), f.nik]);
  if (f.roleKey) rows.push([t('pc.role'), t('role.' + f.roleKey + '.name')]);
  if (f.branch) rows.push([t('pc.branch'), f.branch]);
  if (f.team) rows.push([t('users.team'), f.team]);
  if (f.status) rows.push([t('users.status'), <Badge key="s" label={t('users.' + f.status)} {...badgeFor('personStatus', f.status)} domain="personStatus" />]);
  const lang: Lang = p?.prefs.lang ?? 'en';
  const side = f.certs ? { title: t('pc.cert'), items: certItems(f.name, lang).map((c) => ({ icon: 'workspace_premium', title: c.title, sub: c.sub, rows: [
    [t('users.status'), <Badge key="s" label={t(c.valid ? 'pc.cert.on' : 'pc.cert.off')} {...badgeProps('fixed', c.valid ? 'pc.cert.on' : 'pc.cert.off')} />] as Row,
    [t('pc.certU'), dfmt(c.until, lang)] as Row] })) } : undefined;
  const toPage = f.roleKey === 'rm' && !!side && inScope(viewer.role, f.name, viewer.name, {}, ROLES[viewer.role].an);   // rule PC-07: the card of an RM has the button View Detail for the viewers who may open the page of that RM (RD-01)
  return { name: f.name, picture: true, ...(f.position ? { subtitle: f.position } : f.roleKey ? { subtitle: t('role.' + f.roleKey + '.name') } : {}), rows, ...(side ? { side } : {}), ...(toPage ? { action: { label: t('pc.view'), href: '#/analytics/' + encodeURIComponent(f.name) } } : {}) };
}

/** `role`: the role written next to the name when it is known (a role key); the directory wins. A name that is not a user (a dash, "unassigned", a customer) stays plain text. */
export function UserName({ name, role, trigger = 'name' }: { name: string; role?: string; trigger?: 'name' | 'avatar' }) {
  const data = useUserCard(name, role);
  return data ? <ProfileCard data={data} trigger={trigger} /> : <>{name}</>;
}

/** The card data of a customer for the viewer (PC-05), or null when the customer is not in the data. */
export function useCustomerCard(c: { id?: string; name: string } | null): ProfileCardData | null {
  const p = usePrefsOptional(), lang: Lang = p ? p.prefs.lang : 'en', t = (k: string) => (p ? p.t(k) : translate('en', k)), viewer = useViewer(), app = useAppDataOptional();
  const rec = c ? (app ? app.data.seed.CUS : seedCustomers()).find((x) => (c.id ? x.id === c.id : x.name === c.name)) : undefined;   // an overlay (a drawer) may be mounted outside the data provider: the customers are the static seed
  if (!rec) return null;
  const f = customerFields(rec, viewer), rows: Row[] = [];
  if (f.nik) rows.push([t('pc.nik'), f.nik]);
  if (f.id) rows.push([t('pc.id'), f.id]);
  if (f.status) rows.push([t('users.status'), <Badge key="s" label={t('users.' + f.status)} {...badgeFor('personStatus', f.status)} domain="personStatus" />]);
  if (f.aum !== undefined) rows.push([t('det.aum'), idr(f.aum, lang)]);
  if (f.risk) rows.push([t('pc.risk'), t('risk.' + f.risk)]);
  if (f.rm) rows.push([t('f.rm'), f.rm]);
  return { name: f.name, subtitle: f.seg, rows, ...(f.href ? { action: { label: t('pc.view'), href: f.href } } : {}) };
}

/** A customer name as the trigger of the customer card. `id`: the customer id when the screen has it (otherwise the name is looked up). Not a known customer: plain text. */
export function CustomerName({ name, id, trigger = 'name' }: { name: string; id?: string; trigger?: 'name' | 'avatar' }) {
  const data = useCustomerCard(name ? { name, ...(id ? { id } : {}) } : null);
  return data ? <ProfileCard data={data} trigger={trigger} /> : <>{name}</>;
}

/** The card data of a product (UN-03): the logo of its issuer, the name, the category and only the most important facts (code, issuer, risk level) and the link to the product detail. Null when the product is not in the catalogue. */
export function useProductCard(p: { code?: string; name?: string } | null): ProfileCardData | null {
  const pf = usePrefsOptional(), lang: Lang = pf ? pf.prefs.lang : 'en', t = (k: string) => (pf ? pf.t(k) : translate('en', k));
  const x: ProductInfo | undefined = p ? DIRECTORY.find((d) => (p.code ? d.code === p.code : d.en === p.name || d.id === p.name)) : undefined;
  if (!x) return null;
  const rows: Row[] = [[t('pc.pcode'), x.code], [t('pc.issuer'), ISSUERS[x.issuer] ?? x.issuer]];
  if (x.risk) rows.push([t('pr.risk'), t('risk.' + riskKeyOf(x.risk))]);
  return { name: lang === 'id' ? x.id : x.en, subtitle: t('pd.cat.' + x.category), rows, logo: { name: ISSUERS[x.issuer] ?? x.issuer, src: productLogo(x.code, x.issuer) }, action: { label: t('pc.pview'), href: '#/catalog/' + x.code } };
}

/** A product name or label as the trigger of the product card (UN-03): hover, focus, tap, no text decoration, the font of the text around it. `code` when the screen has it (otherwise the name is looked up). Not a catalogue product: plain text. */
export function ProductName({ code, name, label, trigger = 'name' }: { code?: string; name?: string; /** what the trigger shows instead of the name (a name cut in the middle in a table cell) */ label?: ReactNode; trigger?: 'name' | 'avatar' }) {
  const data = useProductCard(code || name ? { ...(code ? { code } : {}), ...(name ? { name } : {}) } : null);
  return data ? <ProfileCard data={data} trigger={trigger} {...(label ? { label } : {})} /> : <>{label ?? name ?? code ?? ''}</>;
}

/** A sentence from the dictionary with `{key}` replaced by nodes (unknown keys become empty, like fill()), for texts such as "Needs review by {n}". */
export function fillUsers(tpl: string, vars: Record<string, ReactNode>): ReactNode {
  return tpl.split(/(\{\w+\})/).map((part, i) => { const m = /^\{(\w+)\}$/.exec(part); return m ? <Fragment key={i}>{vars[m[1]!] ?? ''}</Fragment> : part; });
}
