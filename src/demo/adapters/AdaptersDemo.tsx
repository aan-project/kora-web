// Developer demo for the M5 adapters. Routes: /table, /chart, /blank (an empty page, so navigation away unmounts everything).
// Not part of the product and not in the prototype: it is served as adapters-demo.html and used by the e2e stress test.
import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { usePrefs } from '../../app/providers/PrefsProvider.tsx';
import type { ChartCtor } from '../../design-system/adapters/chartTypes.ts';
import type { DtLib } from '../../design-system/adapters/dtTypes.ts';
import { adapterStats } from '../../design-system/adapters/lifecycle.ts';
import { ChartDemo } from './ChartDemo.tsx';
import { TableDemo } from './TableDemo.tsx';

function Stats() {
  const [s, setS] = useState(adapterStats.snapshot);
  useEffect(() => { const t = setInterval(() => setS(adapterStats.snapshot), 300); return () => clearInterval(t); }, []);
  return <output data-testid="stats">{`charts ${s.chartsLive} live (${s.chartsCreated}/${s.chartsDestroyed}) · tables ${s.tablesLive} live (${s.tablesCreated}/${s.tablesDestroyed})`}</output>;
}

export function AdaptersDemo({ dtLib, chartLib }: { dtLib?: DtLib | null; chartLib?: ChartCtor }) {
  const { prefs, setPref } = usePrefs();
  return (
    <main style={{ padding: 16, maxWidth: 1100, margin: '0 auto' }}>
      <h1>Adapters demo</h1>
      <nav className="tb" aria-label="Demo pages">
        <NavLink to="/table">Table</NavLink> <NavLink to="/chart">Chart</NavLink> <NavLink to="/blank">Blank</NavLink>
        <button type="button" data-testid="mode-light" aria-pressed={prefs.mode === 'light'} onClick={() => setPref('mode', 'light')}>Light</button>
        <button type="button" data-testid="mode-dark" aria-pressed={prefs.mode === 'dark'} onClick={() => setPref('mode', 'dark')}>Dark</button>
        <button type="button" data-testid="lang-id" aria-pressed={prefs.lang === 'id'} onClick={() => setPref('lang', prefs.lang === 'id' ? 'en' : 'id')}>Language</button>
        <Stats />
      </nav>
      <Routes>
        <Route path="/table" element={dtLib === undefined ? <TableDemo /> : <TableDemo dtLib={dtLib} />} />
        <Route path="/chart" element={<ChartDemo chartLib={chartLib} />} />
        <Route path="/blank" element={<p data-testid="blank">Blank</p>} />
        <Route path="*" element={<Navigate to="/table" replace />} />
      </Routes>
    </main>
  );
}
