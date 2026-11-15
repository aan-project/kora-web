// Shared setup for the rule guard tests (docs/design-system/rules-register.md). A rule test is named "[ID] sentence" and the id must exist in the register.
import { readFileSync, readdirSync } from 'node:fs';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginView } from '../../../src/features/auth/LoginView';
import { PagePlaceholder } from '../../../src/app/pages/PlaceholderPages';
import { OverlayProvider } from '../../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../../src/app/providers/VeilProvider';
import { RouteGate } from '../../../src/app/routing/RouteGate';
import { AppShell } from '../../../src/app/shell/AppShell';
import { ScenarioProvider } from '../../../src/scenarios/ScenarioProvider';
import { AppDataProvider } from '../../../src/app/providers/AppDataProvider';

export function Shell({ at }: { at: string }) {
  return (
    <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><VeilProvider><OverlayProvider>
      <MemoryRouter initialEntries={[at]}>
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><PagePlaceholder page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>
  );
}
export const signIn = (role: string, name = 'Andi Wijaya') => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email: 'andi.wijaya@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
export const setWidth = (w: number) => Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });

const DIR = 'src/design-system/styles/';
/** The whole stylesheet in the order of index.css. */
/** The style files read as the base weights: since DS 2.72 every `font-weight:N` is `calc(N + var(--fw-shift,0))` (the default weight of Branding, FW-02); the rules of the owner speak of N, so the tests read N. */
export const baseWeights = (s: string): string => s.replace(/calc\((\d+) \+ var\(--fw-shift,0\)\)/g, '$1');
export const allCss = (): string => baseWeights([...readFileSync(DIR + 'index.css', 'utf8').matchAll(/@import '\.\/([^']+)';/g)].map((m) => readFileSync(DIR + m[1], 'utf8')).join('\n'));
export const cssFile = (n: string): string => baseWeights(readFileSync(DIR + readdirSync(DIR).find((f) => f.startsWith(n))!, 'utf8'));
/** Body of the first rule whose selector list contains `sel` exactly (e.g. ".fr"), searched across `css`. */
export const rules = (css: string, sel: string): string[] => {
  const out: string[] = [];
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}@]+)\{([^{}]*)\}/g)) if (m[1]!.split(',').map((s) => s.trim()).includes(sel)) out.push(m[2]!);
  return out;
};
export const src = (p: string): string => readFileSync(p, 'utf8');
