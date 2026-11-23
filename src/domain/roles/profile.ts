// What a profile card may show about a person to a given viewer (rules PC-01 and PC-05, owner decision 2026-10-25). Pure.
// Internal user (the user directory, DemoUser + DEMO_PROFILE):
//   subtitle (position) and role: everyone who sees the name;
//   NIK: viewers with `adm.users` and the own card;
//   branch and team: viewers with `log.view.team` or `log.view.all`, and the own card;
//   status (active / inactive): viewers with `adm.users`.
// Customer (Customer record): everything below the name and the segment needs `cust.view` and the customer in the viewer's scope. The NIK of a customer is a demo value derived from the id, masked.
// The demo data holds no phone, email or photo, so none is offered.
import type { Customer } from '../data/types.ts';
import { DEMO_PROFILE, type DemoUser } from '../admin/users.ts';
import { statusOf } from '../admin/usersState.ts';
import { inScope, roleHas } from './access.ts';
import { ROLES, type RoleKey } from './roles.ts';

export interface ProfileFields { name: string; roleKey?: RoleKey; position?: string; nik?: string; branch?: string; team?: string; status?: 'active' | 'inactive'; /** rule VC-01: the certifications of an RM (from Core Banking) */ certs?: boolean; system?: boolean }
export interface ProfileViewer { role: RoleKey; name: string }

const isRole = (r: string | undefined): r is RoleKey => !!r && r in ROLES;

/** First four and last four digits of a 16-digit NIK, the rest as dots. */
export const maskNik = (nik: string): string => (nik.length >= 8 ? nik.slice(0, 4) + '\u2022'.repeat(nik.length - 8) + nik.slice(-4) : nik);
/** The demo NIK of a customer: 16 digits derived from the customer id (invented, stable). */
export const demoCustNik = (id: string): string => '3173' + String((Number(id.replace(/\D/g, '')) || 0) * 7919 + 1000000000).padStart(12, '0').slice(-12);

/** `actor`: the name and the role written on the event; an empty name or the role `sys` is the system. */
export function profileFields(actor: { name: string; role?: string }, users: readonly DemoUser[], viewer: ProfileViewer): ProfileFields {
  if (!actor.name || actor.role === 'sys') return { name: '', system: true };
  const u = users.find((x) => x[0] === actor.name), roleKey = u ? u[1] : isRole(actor.role) ? actor.role : undefined, d = DEMO_PROFILE[actor.name];
  const out: ProfileFields = { name: actor.name, ...(roleKey ? { roleKey } : {}), ...(d ? { position: d.position } : {}) };
  const own = viewer.name === actor.name, team = roleHas(viewer.role, 'log.view.team') || roleHas(viewer.role, 'log.view.all') || own;
  if (d && (roleHas(viewer.role, 'adm.users') || own)) out.nik = d.nik;
  if (d && team) out.branch = d.branch;
  if (u && u[2] && team) out.team = u[2];
  if (u && (roleHas(viewer.role, 'adm.users') || (roleKey === 'rm' && team))) out.status = statusOf(u);   // rule PC-06: the card of an RM shows his status under the team to those who see the team
  if (roleKey === 'rm' && team) out.certs = true;   // rule VC-01: only the people who may see the team, and the RM himself
  return out;
}

export interface CustomerFields { name: string; seg: string; id?: string; nik?: string; status?: 'active' | 'inactive'; aum?: number; risk?: string; rm?: string; href?: string }
/** The customer card: name and segment for everyone; the rest and the link to the Customer 360 only for a viewer with `cust.view` who has the customer in scope. */
export function customerFields(c: Customer, viewer: ProfileViewer): CustomerFields {
  const out: CustomerFields = { name: c.name, seg: c.seg };
  if (roleHas(viewer.role, 'cust.view') && inScope(viewer.role, c.rm, viewer.name)) Object.assign(out, { id: c.id, nik: maskNik(demoCustNik(c.id)), status: c.status, aum: c.aum, risk: c.risk, rm: c.rm, href: '#/customers/' + c.id });
  return out;
}
