// The layout of a stepper form, chosen on the page itself and remembered per page under kora.react.layout.<page> (rule DK-24): 'h' the stepper along the top with Back and Next
// (the default), 'v' the whole form as one page without Back and Next. A change reaches every part of the page (the head and the form) at once.
import { useSyncExternalStore } from 'react';
import { readJSON, writeJSON } from './reactStorage';

export type FormLayout = 'h' | 'v';
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const loadLayout = (page: string): FormLayout => (readJSON<unknown>('layout.' + page, 'h') === 'v' ? 'v' : 'h');
export function saveLayout(page: string, v: FormLayout): void { writeJSON('layout.' + page, v); listeners.forEach((f) => f()); }
export function useFormLayout(page: string): [FormLayout, (v: FormLayout) => void] {
  const v = useSyncExternalStore(subscribe, () => loadLayout(page), () => 'h' as FormLayout);
  return [v, (x) => saveLayout(page, x)];
}
