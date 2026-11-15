// The oracle of the prototype drawers (baseline/golden) is kept as a source of FACTS for the pages that replaced them (DS 2.67: the request and the read-only brief are detail pages): every label and value of a detail
// row, and every button of the footer, that the prototype drawer showed must still be on the page. The markup is not compared any more (a page has its own layout).
const text = (e: Element): string => (e.textContent ?? '').replace(/\s+/g, ' ').trim();
export interface Facts { rows: { label: string; value: string }[]; buttons: string[] }
export function factsOf(html: string): Facts {
  const box = document.createElement('div'); box.innerHTML = html;
  const rows = Array.from(box.querySelectorAll('.dr')).map((r) => ({ label: text(r.children[0] ?? r), value: r.children[1] ? text(r.children[1]) : '' }));
  const buttons = Array.from(box.querySelectorAll('.df button, .df a.btn')).map((b) => text(b)).filter((x) => x && x !== 'Close' && x !== 'Tutup');
  return { rows, buttons };
}
/** The facts of the drawer that are missing from the page text (an empty list when the page keeps them all). */
export function missing(f: Facts, page: string): string[] {
  const p = page.replace(/\s+/g, ' ');
  return [...f.rows.flatMap((r) => [p.includes(r.label) ? '' : 'label ' + r.label, r.value && !p.includes(r.value) ? 'value ' + r.label + ': ' + r.value : '']), ...f.buttons.map((b) => (p.includes(b) ? '' : 'button ' + b))].filter(Boolean);
}
