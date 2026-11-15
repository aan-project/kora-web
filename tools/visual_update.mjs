// Updates the visual regression baselines (tests/e2e/__screenshots__) and writes the reason to docs/migration-log.md.
// Usage: npm run test:visual:update -- "why the screens changed on purpose"   (a reason is required; look at the new images before committing them).
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const reason = process.argv.slice(2).join(' ').trim();
if (reason.length < 15) { console.error('A reason of at least 15 characters is required: npm run test:visual:update -- "why the screens changed"'); process.exit(1); }
// VISUAL_MISSING_ONLY=1 writes only snapshots that do not exist yet and leaves the existing ones (and their diffs) alone
const mode = process.env.VISUAL_MISSING_ONLY ? '--update-snapshots=missing' : '--update-snapshots';
const r = spawnSync('npx', ['playwright', 'test', 'tests/e2e/visual', mode], { stdio: 'inherit' });
if (r.status !== 0 && !process.env.VISUAL_MISSING_ONLY) { console.error('Playwright failed; the migration log was not written.'); process.exit(r.status ?? 1); }
const walk = (d) => (existsSync(d) ? readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; }) : []);
const n = walk('tests/e2e/__screenshots__').filter((f) => f.endsWith('.png')).length;
const d = new Date().toISOString().slice(0, 10);
appendFileSync('docs/migration-log.md', `\n- Visual baselines updated (${d}): ${reason} (${n} snapshots in tests/e2e/__screenshots__). Do not accept a broken screen as a baseline.\n`);
console.log(`Updated ${n} snapshots; reason written to docs/migration-log.md`);
