// Port of the prototype's applyAll() / loadFont(): writes tokens, theme, language, title, favicon and the brand font into the document.
import { buildTokens } from '../../design-system/tokens/buildTokens.ts';
import type { Brand } from '../../design-system/tokens/palette.ts';
import { faviconHref, fontHref, type Prefs } from './prefsModel.ts';

export function loadFont(doc: Document, f: string): void {
  if (!f || f === 'Figtree' || doc.getElementById('ff-' + f)) return;
  const l = doc.createElement('link');
  l.id = 'ff-' + f; l.rel = 'stylesheet'; l.href = fontHref(f);
  doc.head.appendChild(l);
}

export function applyAppearance(doc: Document, brand: Brand, prefs: Prefs): void {
  let tok = doc.getElementById('tok');
  if (!tok) { tok = doc.createElement('style'); tok.id = 'tok'; doc.head.appendChild(tok); }
  tok.textContent = buildTokens(brand, ':root', prefs.fs);
  const h = doc.documentElement;
  h.dataset.theme = prefs.mode; h.lang = prefs.lang;
  h.dataset.sg = prefs.cards.statGroup; h.dataset.kg = prefs.cards.kpiGroup;   // the cards of a row: separate or one card (WG-10)
  doc.title = brand.appName;
  let ic = doc.getElementById('favl') as HTMLLinkElement | null;
  if (!ic) { ic = doc.createElement('link'); ic.id = 'favl'; ic.rel = 'icon'; doc.head.appendChild(ic); }
  ic.href = faviconHref(brand);
  loadFont(doc, brand.font);
}
