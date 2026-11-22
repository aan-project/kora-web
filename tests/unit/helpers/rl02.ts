// Rule RL-02 (owner decision 2026-11-19): a Branch Manager approves and rejects, an Administrator publishes what was approved, and nobody publishes from the editor. The oracle goldens (the prototype) show the old flow:
// an Administrator who decides, a Branch Manager who sees no proposal of others, a Publish in the editor. A case of the oracle whose output differs for THAT reason only is listed in rl02Diverged.json with its cause
// (every group of causes was read before the list was made: see docs/migration-log.md) and is skipped here; the new flow is guarded by tests/unit/rules/approval.rules.test.tsx. Every other case is still compared.
import { it } from 'vitest';
import list from './rl02Diverged.json';

const L = list as Record<string, Record<string, string>>;
/** `it` that is skipped for a case of the oracle that the approval flow changed on purpose (and only for one that is in the list). */
export const itOracle = (file: string, title: string, fn: () => void): void => { (Object.prototype.hasOwnProperty.call(L[file] ?? {}, title) ? it.skip : it)(title, fn); };
