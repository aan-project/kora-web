// PW-01 (owner request 2026-12-28, "audit keseluruhan teks ... agar menggunakan kata yg mudah dipahami user"): Indonesian UI text and Help Center articles use Indonesian words, not English ones mixed into a sentence.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import id from '../../../src/i18n/id.json';

const WORDS = /(?<![\w.\-/{])(customers?|opportunit(?:y|ies)|rules?|signals?|drafts?|publish(?:ed)?|(?:mem|di)publish|aksi|konektor|usang)(?![\w}])/i;
const KEPT = /Customer 360|\S+@\S+/g;   // names of the product
/** Keys whose wording the owner or an older rule fixed; changing one is the owner's decision. */
const FIXED = new Set(['app.tagline', 'sr.protoT2', 'sr.sc.l.customer', 'rx.fr.oc.hist']);
const bad = (s: string) => WORDS.test(s.replace(KEPT, ''));

describe('plain words (PW-01)', () => {
  it('[PW-01] Indonesian texts do not mix in English words that have a plain Indonesian word', () => {
    expect(Object.entries(id as Record<string, string>).filter(([k, v]) => !FIXED.has(k) && bad(v)).map(([k, v]) => k + ': ' + v)).toEqual([]);
  });
  it('[PW-01] the same holds for the Indonesian Help Center articles', () => {
    const dir = 'src/content/help/id/';
    const lines = readdirSync(dir).flatMap((f) => readFileSync(dir + f, 'utf8').split('---').slice(2).join('---').split('\n').map((l) => f + ': ' + l.replace(/\]\([^)]*\)|`[^`]*`|"[^"]*"/g, '')));
    expect(lines.filter((l) => bad(l.slice(l.indexOf(': '))))).toEqual([]);
  });
});
