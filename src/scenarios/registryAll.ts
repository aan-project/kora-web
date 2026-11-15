// The scenarios the app knows: the generated copy of the prototype's (registry.ts) and the daily run's (registryRun.ts).
import { SCEN, SCM, SCT, type ScenarioMeta, type ScenarioRow, type ScenarioText } from './registry';
import { SCEN_RUN, SCM_RUN, SCT_RUN } from './registryRun';

export const SCEN_ALL: readonly ScenarioRow[] = [...SCEN, ...SCEN_RUN];
export const SCM_ALL: Readonly<Record<string, ScenarioMeta>> = { ...SCM, ...SCM_RUN };
export const SCT_ALL: Readonly<Record<'en' | 'id', Readonly<Record<string, ScenarioText>>>> = { en: { ...SCT.en, ...SCT_RUN.en }, id: { ...SCT.id, ...SCT_RUN.id } };
