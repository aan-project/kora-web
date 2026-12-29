import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

/** The roles that no longer exist (Marketing, removed 2026-11-20): the cases of the frozen prototype goldens (baseline/golden/*.json) written for such a role are left out when a test reads the file; the files themselves are never edited. */
const RETIRED_ROLES = ['mkt'];
const goldenWithoutRetiredRoles = (): Plugin => ({
  name: 'golden-without-retired-roles', enforce: 'pre',
  transform(code, id) {
    if (!/baseline\/golden\/[^/]+\.json$/.test(id.split('?')[0]!)) return null;
    let d: Record<string, unknown> & { meta?: Record<string, unknown> };
    try { d = JSON.parse(code); } catch { return null; }
    if (!d || typeof d !== 'object') return null;
    const role = (c: unknown): string | undefined => { const o = c as { role?: string; s?: { role?: string } } | null; return o && typeof o === 'object' ? (o.role ?? o.s?.role) : undefined; };
    let changed = false;
    if (Array.isArray(d.scen) && d.scm && d.sct) {   // the scenarios of the screens that no longer exist (Marketing, removed 2026-11-20)
      const GONE = ['audience-builder', 'engagement-brief', 'engagement-request', 'marketing'], oldRows = d.scen as string[][], ids = new Set(oldRows.filter((r) => GONE.includes(r[1]!)).map((r) => r[0]!));
      if (ids.size) {
        changed = true; d.scen = (d.scen as string[][]).filter((r) => !ids.has(r[0]!));
        const drop = (o: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([k]) => !ids.has(k)));
        d.scm = drop(d.scm as Record<string, unknown>); const sct = d.sct as Record<string, Record<string, unknown>>; d.sct = { en: drop(sct.en!), id: drop(sct.id!) };
        const heal = d.heal as Record<string, unknown> | undefined; if (heal) d.heal = Object.fromEntries(Object.entries(heal).filter(([k]) => !GONE.includes(k)));
        const rows = (d.scen as string[][]), still = new Set(rows.map((r) => r[2]!)), gone = new Set(oldRows.filter((r) => ids.has(r[0]!)).map((r) => r[2]!)); for (const e of still) gone.delete(e);
        const on = d.on as { ids?: string[]; on?: unknown[][]; any?: unknown[][] } | undefined;
        if (on) d.on = { ...on, ...(Array.isArray(on.ids) ? { ids: on.ids.filter((i) => !ids.has(i)) } : {}), ...(Array.isArray(on.on) ? { on: on.on.filter((r) => !GONE.includes(r[0] as string)) } : {}), ...(Array.isArray(on.any) ? { any: on.any.filter((r) => !gone.has(r[0] as string)) } : {}) };
      }
    }
    if (Array.isArray(d.chartSpecs) && d.charts && typeof d.charts === 'object') {   // the chart goldens are keyed by the index of their spec: the keys follow the specs that stay
      const keep: number[] = []; (d.chartSpecs as unknown[]).forEach((c, i) => { if (!RETIRED_ROLES.includes(role(c) as string)) keep.push(i); });
      if (keep.length !== (d.chartSpecs as unknown[]).length) {
        const at = new Map(keep.map((o, n) => [o, n])), out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(d.charts as Record<string, unknown>)) { const m = /^(\d+)\/(.*)$/.exec(k); if (!m) { out[k] = v; continue; } const n = at.get(Number(m[1])); if (n !== undefined) out[n + '/' + m[2]] = v; }
        d.charts = out;
      }
    }
    for (const k of Object.keys(d)) {
      const L = d[k]; if (!Array.isArray(L)) continue;
      const kept = L.filter((c) => !RETIRED_ROLES.includes(role(c) as string)); if (kept.length === L.length) continue;
      d[k] = kept; changed = true;
      if (k === 'cases' && d.meta && typeof d.meta.n === 'number') d.meta.n = kept.length;
      if (k === 'cases' && d.meta && Array.isArray(d.meta.counts)) d.meta.counts = [kept.length, ...(d.meta.counts as number[]).slice(1)];
    }
    if (!changed) return null;
    return { code: JSON.stringify(d), map: null };   // still JSON: the json plugin of Vite turns it into a module
  },
});

// base './' keeps the build usable from any sub-path (the app uses hash routing).
export default defineConfig({
  base: './',
  plugins: [react(), ...(process.env.VITEST ? [goldenWithoutRetiredRoles()] : [])],
  // adapters-demo.html is the M5 developer demo and the target of the adapter e2e stress test.
  // M13.4: React and the router are one vendor chunk; jQuery + DataTables (about a third of the former shared chunk) are their own chunk, fetched only by the pages that
  // show a table. ApexCharts stays a dynamic import. The warning limit sits just above the lazy ApexCharts chunk (526 kB) so any other large chunk is reported.
  build: {
    chunkSizeWarningLimit: 560,
    rollupOptions: {
      input: { main: resolve(__dirname, 'index.html'), adaptersDemo: resolve(__dirname, 'adapters-demo.html') },
      output: {
        manualChunks(id: string) {
          if (/node_modules\/(jquery|datatables\.net[^/]*)\//.test(id)) return 'datatables';
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|@remix-run\/router|scheduler)\//.test(id)) return 'react-vendor';
          return undefined;
        },
      },
    },
  },
  // 20 s per test: the Design System and Home route tests render large pages and exceeded the 5 s default on a loaded machine (Mac runs of 6.8).
  test: { environment: 'jsdom', include: ['tests/unit/**/*.test.ts?(x)'], testTimeout: 20000, setupFiles: ['tests/unit/setup/oracleSeed.ts', 'tests/unit/setup/oracleWords.ts'] },
});
