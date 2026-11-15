// The people an export can be sent to by email (rule EX-06; owner decision 2026-11-09): the colleagues of the identity source and the customers the person may see. DEMONSTRATION DATA ONLY: the email of a colleague is the
// one of the demo account, the email and the NIK of a customer are made up from the customer (`mail-demo.id`), nobody's real contact data. The NIK is shown masked, never in full.
import { DEMO_IDENTITIES } from '../auth/identity.ts';
import { DEMO_PROFILE } from '../admin/users.ts';
import { inScope } from '../roles/access.ts';
import type { PerfEnv } from '../analytics/perf.ts';

export interface ExpRecipient { id: string; name: string; email: string; nik: string; kind: 'staff' | 'customer' | 'external' }
export const MIN_CHARS = 3, MAX_SUGGEST = 8;
export const isEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
export const maskNik = (nik: string): string => (nik ? '•••• ' + nik.slice(-4) : '—');
const slug = (n: string) => n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');

export function recipientDirectory(env: PerfEnv): ExpRecipient[] {
  const staff: ExpRecipient[] = DEMO_IDENTITIES.filter((i) => i.status !== 'inactive').map((i) => ({ id: 'u:' + i.id, name: i.name, email: i.email, nik: DEMO_PROFILE[i.name]?.nik ?? '', kind: 'staff' as const }));
  const cust: ExpRecipient[] = env.seed.CUS.filter((c) => inScope(env.role, c.rm, env.sessName, env.flags)).map((c) => ({ id: 'c:' + c.id, name: c.name, email: slug(c.name) + '@mail-demo.id', nik: '31710' + String(Number(c.id.replace(/\D/g, '')) || 0).padStart(11, '0'), kind: 'customer' as const }));
  return [...staff, ...cust];
}

/** Suggestions for what was typed: nothing before three characters; name, email or NIK digits; colleagues first; those already chosen are left out; at most eight. */
export function searchRecipients(dir: readonly ExpRecipient[], q: string, chosen: readonly Pick<ExpRecipient, 'id'>[]): ExpRecipient[] {
  const n = q.trim().toLowerCase(); if (n.length < MIN_CHARS) return [];
  const taken = new Set(chosen.map((c) => c.id));
  const hit = dir.filter((r) => !taken.has(r.id) && (r.name.toLowerCase().includes(n) || r.email.toLowerCase().includes(n) || (/^\d+$/.test(n) && r.nik.includes(n))));
  return [...hit.filter((r) => r.kind === 'staff'), ...hit.filter((r) => r.kind !== 'staff')].slice(0, MAX_SUGGEST);
}
