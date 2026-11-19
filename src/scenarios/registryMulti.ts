// The scenario of a customer with more than one opportunity (rule DA-04, owner 2026-11-19), written by hand like `registryRun.ts`; `registry.ts` stays the generated copy of the prototype's 200 scenarios.
import type { ScenarioMeta, ScenarioRow, ScenarioText } from './registry';

export const SCEN_MULTI: readonly ScenarioRow[] = [['c3-multi', 'customer-360', 'multiopp']];
export const SCM_MULTI: Readonly<Record<string, ScenarioMeta>> = { 'c3-multi': { g: 'biz', sv: 'low', cmp: 'c.c3act', rec: 'restore', trg: 'load' } };
export const SCT_MULTI: Readonly<Record<'en' | 'id', Readonly<Record<string, ScenarioText>>>> = {
  en: { 'c3-multi': ['Several opportunities', 'The customer has three open opportunities, not one.', 'The side panel lists all three, ranked; the quick actions go to the first; the opportunity list and the counts show the same three; turning the scenario off takes the two extra ones away unless one has an activity.'] },
  id: { 'c3-multi': ['Beberapa peluang', 'Customer memiliki tiga peluang terbuka, bukan satu.', 'Panel samping menampilkan ketiganya berurutan; aksi cepat menuju yang pertama; daftar peluang dan angka-angkanya menunjukkan ketiganya; mematikan skenario mengambil dua peluang tambahan kecuali yang sudah punya aktivitas.'] },
};
