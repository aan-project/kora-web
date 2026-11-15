// Demo of the ApexChart adapter: data change (updateOptions), theme change (recreate) and the failure fallback with Retry.
import { useState } from 'react';
import { ApexChart } from '../../design-system/adapters/ApexChart.tsx';
import { withChart } from '../../design-system/adapters/chartBase.ts';
import type { ChartCtor } from '../../design-system/adapters/chartTypes.ts';
import { Card } from '../../design-system/components/Card.tsx';
import { ErrorState, RetryButton } from '../../design-system/components/States.tsx';
import { DIST, DIST_LABELS, TREND } from './demoData.ts';

export function ChartDemo({ chartLib }: { chartLib?: ChartCtor }) {
  const [variant, setVariant] = useState(0);
  const [failing, setFailing] = useState(false);
  const [reset, setReset] = useState(0);
  const retry = () => { setFailing(false); setReset((r) => r + 1); };
  const fb = <ErrorState size="md" icon="bar_chart" title="Chart unavailable" desc="The chart could not be drawn." cta={<RetryButton onClick={retry} />} />;
  const guard = <T,>(f: () => T): T => { if (failing) throw new Error('simulated chart failure'); return f(); };
  return (
    <section data-testid="chart-demo">
      <div className="tb">
        <button type="button" data-testid="chart-data" onClick={() => setVariant((v) => 1 - v)}>Change data ({variant})</button>
        <label><input type="checkbox" data-testid="chart-fail" checked={failing} onChange={(e) => setFailing(e.target.checked)} /> Simulate chart failure</label>
      </div>
      <Card title="Distribution" body={
        <ApexChart id="dist" lib={chartLib} dataKey={'d' + variant} resetKey={reset} fallback={fb}
          build={(b) => guard(() => withChart(b, { type: 'donut' }, { series: [...DIST[variant]], labels: [...DIST_LABELS], legend: { position: 'bottom' }, plotOptions: { pie: { donut: { size: '68%' } } } }))} />} />
      <Card title="Trend" body={
        <ApexChart id="trend" lib={chartLib} dataKey={'t' + variant} resetKey={reset} minHeight={260} fallback={fb}
          build={(b) => guard(() => withChart(b, { type: 'bar', height: 260 }, { series: [{ name: 'Items', data: [...TREND[variant]] }], plotOptions: { bar: { borderRadius: 4, columnWidth: '50%' } } }))} />} />
    </section>
  );
}
