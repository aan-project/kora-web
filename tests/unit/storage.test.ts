import { beforeEach, describe, expect, it } from 'vitest';
import { reactKey, readJSON, removeKey, writeJSON } from '../../src/lib/reactStorage';

describe('reactStorage namespace isolation', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it('writes only kora.react.* keys and leaves prototype keys untouched', () => {
    localStorage.setItem('kora.prefs', 'SENTINEL');
    writeJSON('prefs', { a: 1 });
    expect(localStorage.getItem('kora.prefs')).toBe('SENTINEL');
    expect(Object.keys(localStorage).sort()).toEqual(['kora.prefs', 'kora.react.prefs']);
    expect(readJSON('prefs', null)).toEqual({ a: 1 });
    removeKey('prefs');
    expect(localStorage.getItem('kora.prefs')).toBe('SENTINEL');
  });
  it('rejects names that already look like prototype keys', () => {
    expect(() => reactKey('kora.prefs')).toThrow();
    expect(() => reactKey('../x')).toThrow();
  });
  it('returns the fallback on corrupted JSON', () => {
    localStorage.setItem('kora.react.x', '{bad');
    expect(readJSON('x', 7)).toBe(7);
  });
});
