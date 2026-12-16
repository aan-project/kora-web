// DotText (rules DOT-01 and DOT-02, owner decision 2026-12-14): every " · " that separates the parts of a line is drawn as a small soft dot. The text stays in the line (it wraps,
// cuts, is read and is copied as before): only the mark is hidden and the dot is drawn beside it. Elements of their own (`kr-*`), so no rule for a `span` of a place reaches them.
import { createElement, type ReactNode } from 'react';

const SEP = /( · |^· )/;
const has = (n: ReactNode): boolean => (typeof n === 'string' ? SEP.test(n) : Array.isArray(n) && n.some(has));
function parts(n: ReactNode): ReactNode[] {
  if (Array.isArray(n)) return n.flatMap(parts);
  if (typeof n !== 'string') return [n];
  return n.split(SEP).map((s, i) => (i % 2 ? createElement('kr-sep', null, createElement('kr-t', null, s), createElement('kr-d', { 'aria-hidden': 'true' })) : s)).filter((s) => s !== '');
}
/** The text (or the text and elements of one line) with its dots drawn; a line without a separator comes back as it was. */
export const dots = (n: ReactNode): ReactNode => (has(n) ? createElement('kr-dots', null, ...parts(n)) : n);
export function DotText({ children }: { children: ReactNode }) { return <>{dots(children)}</>; }
