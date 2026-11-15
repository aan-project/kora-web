// Rule guards SD-01 and SD-02 (owner decision 2026-11-15, DS 2.107.0): the names and the release of the skill. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sync = readFileSync('docs/design-system/skill-sync.md', 'utf8');
describe('Skill distribution (SD-01, SD-02)', () => {
  it('[SD-01] the procedure names the plugin, the skill, the marketplace and the zip, and not the old names', () => {
    for (const n of ['`design-system`', '`praisindo-design`', '`praisindo-design-marketplace`', 'praisindo-design-v<version>.zip', 'aan-project/praisindo-design-marketplace']) expect(sync, n).toContain(n);
    expect(sync).not.toContain('praisindo-design-system');
  });
  it('[SD-02] the release raises the version in plugin.json and marketplace.json, adds a CHANGELOG line, tags the repository and leaves the push to the owner', () => {
    for (const n of ['plugin.json', 'marketplace.json', 'CHANGELOG.md', 'tag `v<version>`', 'The owner pushes']) expect(sync, n).toContain(n);
  });
});
