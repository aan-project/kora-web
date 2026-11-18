// App shell: providers, HashRouter and the route gate. `design` (M3), `home` (M6) and the opportunity list (M7) are real pages; every other route is still a placeholder.
import { HashRouter, Route, Routes } from 'react-router-dom';
import { LoginView } from '../features/auth/LoginView';
import { ExportProvider } from '../features/export/ExportProvider';
import { RulesProvider } from '../features/rules/RulesProvider';
import { MarketingProvider } from '../features/marketing/MarketingProvider';
import { LogProvider } from '../features/log/LogProvider';
import { AppDataProvider } from './providers/AppDataProvider';
import { OverlayProvider } from './providers/OverlayProvider';
import { PrefsProvider } from './providers/PrefsProvider';
import { SessionProvider } from './providers/SessionProvider';
import { ToastProvider } from './providers/ToastProvider';
import { ListMemoryProvider } from '../lib/listMemory';
import { VeilProvider } from './providers/VeilProvider';
import { AppShell } from './shell/AppShell';
import { QaPanel } from '../scenarios/QaPanel';
import { ScenarioProvider } from '../scenarios/ScenarioProvider';
import { RoutedPage } from './RoutedPage';
import { RouteGate } from './routing/RouteGate';

export function App() {
  return (
    <PrefsProvider>
      <SessionProvider>
        <ListMemoryProvider>
        <ScenarioProvider>
        <AppDataProvider>
        <ToastProvider>
          <VeilProvider>
          <OverlayProvider>
            <LogProvider>
            <ExportProvider>
            <MarketingProvider>
            <RulesProvider>
            <HashRouter>
              <Routes>
                <Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><RoutedPage page={p} /></AppShell>} />} />
              </Routes>
              <QaPanel />
            </HashRouter>
            </RulesProvider>
            </MarketingProvider>
            </ExportProvider>
            </LogProvider>
          </OverlayProvider>
          </VeilProvider>
        </ToastProvider>
        </AppDataProvider>
        </ScenarioProvider>
        </ListMemoryProvider>
      </SessionProvider>
    </PrefsProvider>
  );
}
