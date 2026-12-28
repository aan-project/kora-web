// Canonical form of an HTML fragment for parity checks between the prototype's string helpers and the React components.
// Equal canonical forms mean: same elements, same attributes (order-insensitive) and values, same class token order, same text.
// Deliberately ignored: every data-* attribute EXCEPT data-tip (tooltip text, visible behaviour) and data-l (password-meter level,
// used by CSS selectors [data-l="n"]). The other data-* attributes (data-act, data-fmt, data-val, data-opts, ...) are state hooks for the
// prototype's delegated JavaScript; React uses props and handlers. CSS was checked: no other [data-*] selector exists except the
// design-system page's data-act=dsgo / dslogclear (handled with that page). Whitespace-only text nodes are ignored too.
// <x-raw> is a transparent wrapper used by tests to inject HTML-string props. An element with data-user (the profile-card trigger of a user name, rule UN-01) is transparent too.
import { dictionaries } from '../../../src/i18n';
import { legacyApproval } from './approvalLegacy';
import { legacyVars } from './legacy';
const KEEP_DATA = new Set(['data-tip', 'data-l']);
const ignored = (name: string) => name.startsWith('data-') && !KEEP_DATA.has(name);
const BOOL = ['disabled', 'checked', 'hidden', 'readonly', 'required', 'selected', 'multiple'];
const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link']);

/** DS 2.76: components got names and class families of their own (Wizard `.wz-*`, SegmentedControl `.sgc*`, Accordion `.acc*`, AnchorNav `.anv*`, GlobalSearch `.gs*`, RadioCard `.rdc*`, bare Card `.card-bare`). The oracle (the prototype's markup) has the old names, so a class is read back as its old name here. */
const LEGACY: Record<string, string> = { wz: 'sn', sgc: 'sgt', 'sgc-o': 'sgt-o', 'sgc-th': 'sgt-th', acc: 'cc', 'acc-h': 'cch', 'acc-b': 'ccb', 'acc-body': 'ccbody', 'acc-t': 'cct', 'acc-s': 'ccs', anv: 'jl', 'anv-nav': 'jnav', 'anv-list': 'jlist', 'anv-b': 'jb', 'anv-g': 'jg', 'anv-m': 'jm', 'anv-n': 'jn', 'anv-t': 'jt', 'anv-tools': 'jtools', gs: 'sse', 'gs-g': 'ssg', 'gs-i': 'ssi', 'gs-l': 'ssl', 'gs-p': 'ssp', 'card-bare': 'wo-card' };
const legacyClass = (t: string): string => (Object.prototype.hasOwnProperty.call(LEGACY, t) ? LEGACY[t]! : /^wz-/.test(t) ? 'sn-' + t.slice(3) : /^rdc(-|$)/.test(t) ? 'sbtc' + t.slice(3) : t);


/** DS 2.81: a date is a DateField (a text field with a calendar, the ISO value in a hidden input) and a date with a time is a DateField and a Select; the prototype has a native `<input type="date">` or
 *  `type="datetime-local">`. Both are read as one `<x-date id type value>` after the label, so a drawer is still compared with the oracle. A sortable header (`th` with `aria-sort` and the arrow) is read as the plain header,
 *  and the wrapper of a popover drawn in the overlay host is transparent. */
function unifyDates(root: ParentNode) {
  const mk = (id: string, type: string, value: string) => { const x = document.createElement('x-date'); x.setAttribute('id', id); x.setAttribute('type', type); x.setAttribute('value', /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(value) ? value : ''); return x; };
  root.querySelectorAll('input[type="date"], input[type="datetime-local"]').forEach((i) => {   // the oracle
    const inp = i.closest('.inp'), fld = i.closest('.fld'); if (!inp || !fld) return;
    const v = i.getAttribute('value') ?? '';
    inp.replaceWith(mk(i.id, (i as HTMLInputElement).type, /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(v) ? v : ''));   // a native field drops a value that is not a date: the oracle's "bad" is empty
  });
  root.querySelectorAll('.fld.fdt[data-mode="single"]').forEach((f) => {   // the DateField
    const inp = f.querySelector('input[type="text"]:not(.dt-n)'), id = inp?.id ?? '', box = f.querySelector('.inp.dtf'); if (!inp || !box) return;
    const g2 = f.parentElement?.classList.contains('g2') ? f.parentElement : null, tm = g2 ? [...g2.querySelectorAll('select')].find((x) => /-tm$/.test(x.id)) : null;
    const from = f.getAttribute('data-from') ?? '', time = tm ? (tm as HTMLSelectElement).value : '';
    box.replaceWith(mk(id, tm ? 'datetime-local' : 'date', tm ? (from ? from + 'T' + time : '') : from));
    f.querySelectorAll('.dt-n, .fpop-fix').forEach((x) => x.remove());
    ['class', 'data-mode', 'data-from', 'data-to'].forEach((a) => { if (a !== 'class') f.removeAttribute(a); }); f.className = 'fld';
    if (g2 && tm) { const tf = tm.closest('.fld'); tf?.remove(); g2.replaceWith(...Array.from(g2.childNodes)); }
  });
  root.querySelectorAll('th.dt-orderable-asc, th.dt-orderable-desc').forEach((h) => {
    if (h.hasAttribute('aria-sort') && h.getAttribute('tabindex') === '0') { h.removeAttribute('aria-sort'); h.removeAttribute('tabindex'); h.className = h.className.split(' ').filter((c) => !/^dt-(orderable|ordering)/.test(c)).join(' '); if (!h.className) h.removeAttribute('class'); h.querySelectorAll('.dt-column-order').forEach((x) => x.remove()); h.querySelectorAll('.dt-column-title').forEach((x) => x.replaceWith(...Array.from(x.childNodes))); }
  });
  root.querySelectorAll('.fpop-fix').forEach((w) => w.replaceWith(...Array.from(w.childNodes)));
}

function walk(n: Node): string {
  if (n.nodeType === 3) {
    const t = (n.textContent ?? '').replace(/\s+/g, ' ');
    // a space next to a user-name trigger (rule UN-01) was part of the same text in the prototype ("Name <span>"): it stays when the trigger is unwrapped
    const user = (x: Node | null) => !!x && x.nodeType === 1 && (x as Element).hasAttribute('data-user');
    return t.trim() === '' ? (user(n.previousSibling) || user(n.nextSibling) ? ' ' : '') : t;
  }
  if (n.nodeType !== 1) return '';
  const el = n as Element;
  const tag = el.tagName.toLowerCase();
  const kids = Array.from(el.childNodes).map(walk).join('');
  if (tag === 'x-raw') return kids;
  if (el.hasAttribute('data-user')) return kids;   // DS 1.85 (rule UN-01): the profile-card trigger around a user name is a transparent wrapper; the prototype shows the plain name
  const attrs = Array.from(el.attributes)
    .filter((a) => !ignored(a.name))
    .map((a) => [a.name, a.name === 'class' ? a.value.trim().replace(/\s+/g, ' ').replace(/\brsnm\b/g, 'rsn').split(' ').map(legacyClass).join(' ') :   /* DS 2.72: the name of a RichSelect option is `.rsnm` (the bare `.rsn` collided with the notes of the rule result drawer, CD-23); the recorded markup says `rsn` */ a.name === 'style' ? legacyVars(a.value).replace(/calc\((\d+) \+ var\(--fwd,\s?0\)\)/g, '$1') : a.value] as const)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([k, v]) => (v === '' && BOOL.includes(k) ? k : `${k}="${v}"`))
    .join(' ');
  return `<${tag}${attrs ? ' ' + attrs : ''}>${VOID.has(tag) ? '' : kids + `</${tag}>`}`;
}

// Since DS 1.57 a permanent explanatory note is helper text (<p class="mut">), not an Alert. The frozen prototype's golden markup still has these notes as info / success
// alerts. Both sides are brought to the helper-text form before comparing, for exactly these notes (their i18n texts); every other alert is compared unchanged.
// Warning and danger alerts are never converted. A dedicated e2e (noInitialAlerts) checks that no note comes back as an alert.
const NOTE_KEYS = ['sr.protoT', 'sr.protoT2', 'sr.mon.sim', 'users.note', 'adm.global', 'ph.integration', 'sr.noteRev', 'brf.viewOnly', 'sr.rv.s.proposed', 'sr.rv.s.draft',
  'asg.hint', 'dis.hint', 'rx.take.safe', 'lg.note', 'prefs.noteG', 'toa.hint', 'brf.note', 'aud.saveHint', 'rsc.hint', 'rx.no.hint', 'lg.teamNote', 'lg.roNote', 'lg.lock',
  'ov.insight.up', 'ov.insight.flat', 'sg.noActive', 'pm.al.inc', 'pm.sf.noacthi', 'pm.sf.rxdec', 'rx.dec.rec', 'rx.al.capped'];
let NOTE_RE: RegExp[] | null = null;
function noteRes(): RegExp[] {
  if (NOTE_RE) return NOTE_RE;
  const esc = (x: string) => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const out: RegExp[] = [];
  for (const d of [dictionaries.en as Record<string, string>, dictionaries.id as Record<string, string>]) for (const k of NOTE_KEYS) if (d[k]) out.push(new RegExp('^' + d[k].split(/\{\w+\}/).map(esc).join('.*') + '.*$', 's'));
  return (NOTE_RE = out);
}
function softenNotes(root: DocumentFragment): void {
  root.querySelectorAll('div.al.i-info, div.al.i-success').forEach((al) => {
    const span = Array.from(al.children).find((c) => c.tagName === 'SPAN' && !c.classList.contains('ic'));
    if (!span || !al.getAttribute('role')) return;
    const txt = (span.textContent ?? '').trim();
    // the paragraph-after-the-alert rule: the Cust360 insight note and rx.dec.rec carry a trailing note / date text, so match on the start of the text
    if (!noteRes().some((re) => re.test(txt))) return;
    const p = document.createElement('p'); p.className = 'mut';
    const extra = Array.from(al.childNodes).filter((n) => n !== span && !(n as Element).classList?.contains('ic'));
    p.appendChild(document.createTextNode(extra.length ? txt + ' ' : txt));
    extra.forEach((n) => p.appendChild(n));
    al.replaceWith(p);
  });
}

// Since DS 2.68 (rule CD-21, owner decision 2026-11-11) there is no class `.note`: the frozen prototype's blue box `<div class="note"><span class="ic">info</span><span>text</span></div>` (a note that did the job of an Alert)
// is helper text, `<p class="mut">text</p>`, in the React app. Both sides are brought to the helper-text form before comparing; the text and the place stay checked.
function softenBoxNotes(root: DocumentFragment): void {
  root.querySelectorAll('div.note, div.alog-note').forEach((n) => {
    const span = Array.from(n.children).find((c) => c.tagName === 'SPAN' && !c.classList.contains('ic'));
    const p = document.createElement('p'); p.className = 'mut'; p.textContent = (span?.textContent ?? n.textContent ?? '').trim();
    n.replaceWith(p);
  });
}

// Since DS 1.64 every tooltip is the Tooltip component. The frozen prototype's golden markup has the old CSS tips: `<span class="hint" tabindex=0 role=note data-tip=TEXT aria-label=TEXT>` (TipIcon)
// and `<button class="anv-b" data-tip=TEXT ...>` (jump rail). Both sides are brought to the old form before comparing: the Tooltip wrapper is replaced by that markup (the bubble text becomes
// data-tip, the trigger keeps its own attributes). The new behaviour is covered by tooltip.test.tsx and tooltip.spec.ts.
function legacyTips(root: DocumentFragment): void {
  root.querySelectorAll('span.tt-wrap').forEach((w) => {
    const bub = w.querySelector(':scope > [role="tooltip"]'), trig = w.querySelector(':scope > button, :scope > a');
    if (!bub || !trig) return;
    const text = (bub.querySelector('.tt-d')?.textContent ?? bub.textContent ?? '').trim();
    if (trig.classList.contains('tt-trigger')) {
      const s = document.createElement('span'); s.className = 'hint'; s.setAttribute('tabindex', '0'); s.setAttribute('role', 'note'); s.setAttribute('data-tip', text); s.setAttribute('aria-label', text);
      const ic = trig.querySelector('.ic'); if (ic) { if (ic.textContent === 'info') ic.textContent = 'info_outline'; s.appendChild(ic); }
      w.replaceWith(s);
    } else {
      trig.removeAttribute('aria-describedby'); trig.setAttribute('data-tip', text);
      w.replaceWith(trig);
    }
  });
}

// Since DS 1.89 (rules BD-01 to BD-07, owner decision 2026-10-26) there is one badge look: a soft rectangle with an icon. The frozen prototype's golden markup has the old badges: the soft pill
// `<span class="bdg t-soft i-X s-S">label</span>` and the status dot `<span class="dbg i-X s-S live"><i></i>label</span>`. Both sides are brought to one canonical form before comparing:
// `<span class="bdg-c i-X">label</span>`. What stays checked: that it is a badge, its intent (colour) and its text, in the same place. What is no longer compared: the size, the dot, the pulse, the
// icon and the optional title, which are the decision of the owner. The icon of every value is checked by tests/unit/rules/badge.rules.test.tsx (the central map) instead.
// DS 1.92 (rule CH-01, owner decision 2026-10-26): some of the prototype's soft badges are a number, a tag, a name or a version, so they are static Chips now. They are recognised by where they sit or by their text
// (the i18n dictionaries), and become `chp-c` like the Chip does; every other prototype badge keeps its intent in `bdg-c i-X`. The list is deliberate and short: tags and meta of the rule detail and the editor, the
// permission names, the tags of an option card, the error count of the monitoring table, the analytics counts, the "n active" of the scenario panel.
const CHIP_CTX = ['.sbtp-m .bdg', '.rdc .bdg', 'td.num > .bdg'];
let CHIP_TEXT: RegExp[] | null = null;
function chipTexts(): RegExp[] {
  if (CHIP_TEXT) return CHIP_TEXT;
  const esc = (x: string) => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&'), out: RegExp[] = [];
  for (const d of [dictionaries.en as Record<string, string>, dictionaries.id as Record<string, string>]) {
    for (const k of Object.keys(d)) if (k.startsWith('pl.') || k.startsWith('pm.cnt.') || k === 'qa.activeN' || k === 'sr.ds.used') out.push(new RegExp('^' + d[k]!.split(/\{\w+\}/).map(esc).join('.*') + '$', 's'));
  }
  out.push(/^v\d/);
  return (CHIP_TEXT = out);
}
// the tags of a rule: the badge sits in the field whose label is "Tags" (sr.f.tags)
const inTagsField = (b: Element): boolean => { const l = b.closest('.c3f, .dl-item')?.firstElementChild?.textContent ?? ''; return l !== '' && [dictionaries.en, dictionaries.id].some((d) => (d as Record<string, string>)['sr.f.tags'] === l); };
const isChipBadge = (b: Element, text: string): boolean => CHIP_CTX.some((q) => b.matches(q)) || inTagsField(b) || chipTexts().some((re) => re.test(text));

// DS 2.132 (BD-16, owner 2026-11-18): the channel (4 options) and the type of an opportunity are Badges where the oracle prints them as plain text. A badge whose text is a channel or a signal type label is brought to its plain text on both sides,
// so the oracle and the app are still compared by their words and their place (the intent of those two kinds is the central map, tested in badge.rules).
let TYPE_LABELS: Set<string> | null = null;
const typeLabels = (): Set<string> => (TYPE_LABELS ??= new Set([dictionaries.en, dictionaries.id].flatMap((d) => Object.entries(d as Record<string, string>).filter(([k]) => /^(ch|sig)\./.test(k)).map(([, v]) => v))));
function unifyBadges(root: DocumentFragment): void {
  root.querySelectorAll('span.bdg, span.dbg').forEach((b) => {
    const intent = Array.from(b.classList).find((c) => c.startsWith('i-')) ?? '';
    const text = (b.querySelector(':scope > .bdg-t')?.textContent ?? b.textContent ?? '').trim();
    if (typeLabels().has(text)) { b.replaceWith(document.createTextNode(text)); return; }
    const c = document.createElement('span'); c.className = isChipBadge(b, text) ? 'chp-c' : ('bdg-c ' + intent).trim(); c.textContent = text;
    b.replaceWith(c);
  });
}

// Since DS 1.91 (rules CH-01 to CH-03, owner decision 2026-10-26) the interactive tags are the Chip: the prototype's removable tag `<span class="chip">label<button aria-label>..</button></span>`, its suggestion / preset
// buttons `<button class="fsg">` and the rule editor's value toggles `<button class="sbc on">` all become one canonical form: `<span class="chp-c">label<button aria-label></button></span>` for a removable tag and
// `<button class="chp-c" aria-pressed>` for the others. What stays checked: the label, the aria-pressed state, the aria-label and the place; the legacy class names, the size and the selected class are not compared.
function unifyChips(root: DocumentFragment): void {
  root.querySelectorAll('span.chip, span.chp-r').forEach((c) => { c.className = 'chp-c'; c.querySelectorAll('button').forEach((b) => { b.removeAttribute('class'); b.querySelectorAll('.ic').forEach((i) => i.remove()); }); });
  root.querySelectorAll('button.fsg, button.sbc, button.chp').forEach((b) => { b.className = 'chp-c'; });
  // a count (`.cnt`, `.cnt.hot`, `.jcnt`, `.qa-n`, `.c3sc`) and the static Chip are one canonical form too: the label (and the title / aria-hidden the caller gave) in a `chp-c`
  root.querySelectorAll('span.cnt, span.jcnt, span.qa-n, span.c3sc, span.chp-s').forEach((c) => { c.className = 'chp-c'; });
}

// DS 1.94 (rule CH-07, owner decision 2026-10-26): a button whose label ends in a count "(n)" shows the count as a static Chip inside the button (Button `count`), the label has no "(n)" and the
// accessible name stays "label (n)". The prototype's golden has the text "label (n)" in the button. A button with a trailing numeric Chip and the aria-label "label (n)" becomes the prototype form:
// the Chip text is folded back into the label as " (n)"; the aria-label is kept and compared.
function foldButtonCounts(root: DocumentFragment): void {
  root.querySelectorAll('button').forEach((b) => {
    const c = b.lastElementChild; if (!c || !c.matches('span.chp-c') || !/^\d+$/.test(c.textContent ?? '')) return;
    const n = c.textContent as string, al = b.getAttribute('aria-label'); if (c.nextSibling) return;
    const label = Array.from(b.childNodes).filter((x) => x !== c && !(x as Element).classList?.contains('ic')).map((x) => x.textContent ?? '').join('');
    if (al !== `${label} (${n})`) return;
    c.replaceWith(document.createTextNode(` (${n})`));
  });
}

/** Rules DL-05 and DR-16 (owner 2026-12-18): a DetailItem may carry an info icon on its label and the Reschedule drawer is size md; the oracle has no icon and draws that drawer sm, so both are read its way. */
function dropDetailHints(root: DocumentFragment): void {
  root.querySelectorAll('.dl-item > span > .tt-wrap, .dl-row > span > .tt-wrap').forEach((w) => { const p = w.parentElement!; w.remove(); p.textContent = (p.textContent ?? '').replace(/\s+$/, ''); });
  root.querySelectorAll('.drawer.dw-md').forEach((d) => { if (d.querySelector('[id="rsc-dt"]')) d.classList.replace('dw-md', 'dw-sm'); });
}

// DS 2.88 (rules DL-01, DL-02): the label / value list classes got names that can be read (`.c3fl` is `.dl-grid`, `.c3f` is `.dl-item`); the oracle goldens keep the prototype's, so both sides are read with the old names.
function legacyDetailList(root: DocumentFragment): void {
  root.querySelectorAll('.dl-grid, .dl-item').forEach((e) => { e.classList.replace('dl-grid', 'c3fl'); e.classList.replace('dl-item', 'c3f'); });
}

// DS 2.92 (rules TB-03, TB-27, owner decision 2026-11-14): the Pagination was redrawn (arrows only, first and last page always shown, no rows label, `N /page` options, the count next to the select). The oracle goldens keep the prototype's
// pagination, so on both sides the content of `.pgn` is left out of the comparison; the new markup is guarded by tests/unit/rules/pagination.rules.test.tsx and the tests that read the count and the buttons.
function foldPagination(root: DocumentFragment): void { root.querySelectorAll('.pgn').forEach((p) => { p.replaceChildren(); }); }


/** DS 2.118 (FM-21, FM-22; owner 2026-11-17): an option to switch on or off is a Switch (it was a `label.chk` with a checkbox) and a single choice is a Chip with a check (it was a radio button in
 *  `label.chk` / `label.rad`). The oracle and the React output are read as one `<x-opt checked disabled>` / `<x-pick checked>` with the same text. Only the Switches of the converted lists are read this way
 *  (the ids below are React only); the other switches of the app (a table cell, a saved setting) keep their markup and are still compared with the oracle as they are. */
const SW_ID = /^(cols-|col-|colfix-|excol-|exsec-|rpsec-|rp-save$|srd-recall$|srd-rec-|srd-won$|xrf-)/;
function unifyChoices(root: DocumentFragment): void {
  const el = (tag: string, on: boolean, dis: boolean, kids: Node[]) => { const x = document.createElement(tag); if (on) x.setAttribute('checked', ''); if (dis) x.setAttribute('disabled', ''); x.append(...kids); return x; };
  root.querySelectorAll('label.chk, label.rad').forEach((l) => {   // the oracle
    const i = l.querySelector(':scope > input[type="checkbox"], :scope > input[type="radio"]') as HTMLInputElement | null; if (!i) return;
    const kids = Array.from(l.childNodes).filter((n) => n !== i);
    if (i.type === 'radio') { const x = el('x-pick', i.hasAttribute('checked'), false, []); x.textContent = (l.textContent ?? '').trim(); l.replaceWith(x); } else { const x = el('x-opt', i.hasAttribute('checked'), i.hasAttribute('disabled'), kids); x.childNodes.forEach((n) => { if (n.nodeType === 3 && n.nextSibling) n.textContent = (n.textContent ?? '').replace(/\s+$/, ''); }); l.replaceWith(x); }   // the space before a note is layout (the Switch row has a gap)
  });
  const sw = (l: Element) => { const i = l.querySelector('input') as HTMLInputElement; return { on: i.hasAttribute('checked'), dis: i.hasAttribute('disabled'), text: l.querySelector(':scope > span:last-child')?.textContent ?? '' }; };
  root.querySelectorAll('div.chk').forEach((d) => {   // a Switch with a note next to it (a locked option)
    const l = d.querySelector(':scope > label.swi'); if (!l || !SW_ID.test(l.querySelector('input')?.id ?? '')) return;
    const a = sw(l), rest = Array.from(d.childNodes).filter((n) => n !== l);
    d.replaceWith(el('x-opt', a.on, a.dis, [document.createTextNode(a.text), ...rest]));
  });
  root.querySelectorAll('label.swi').forEach((l) => { if (!SW_ID.test(l.querySelector('input')?.id ?? '')) return; const a = sw(l); l.replaceWith(el('x-opt', a.on, a.dis, [document.createTextNode(a.text)])); });
  root.querySelectorAll('fieldset.rg').forEach((f) => {   // the React RadioGroup: chips with role radio
    const chips = Array.from(f.querySelectorAll(':scope > button.chp[role="radio"]')); if (!chips.length) return;
    const xs = chips.map((c) => { const x = el('x-pick', c.getAttribute('aria-checked') === 'true', false, []); x.textContent = (c.textContent ?? '').replace(/^check/, '').trim(); return x; });
    const lg = f.querySelector(':scope > legend');
    if (lg?.classList.contains('sr-only')) { const d = document.createElement('div'); d.className = 'rw'; d.append(...xs); f.replaceWith(d); } else { f.removeAttribute('role'); f.removeAttribute('data-name'); f.replaceChildren(...(lg ? [lg] : []), ...xs); }
  });
}

/** DS 2.121 (WG-08, WG-09; owner 2026-11-17): a signed number carries `.tnd-up` or `.tnd-dn` (green or red) and the sparkline or the bars of a chart take the colour of the change (brand up, red down). The oracle has neither: the two classes and the
 *  colour of a chart are read away, and `wg-sml` of the compact KPI too (WG-11), so the markup is still compared with the prototype. */
function trendColours(root: DocumentFragment): void {
  root.querySelectorAll('.stats > .stat[aria-pressed="true"]:first-child').forEach((e) => { e.setAttribute('aria-pressed', 'false'); });   // WG-13: the Total card (the first one of a row) is never shown active; the oracle shows it active when there is no filter
  root.querySelectorAll('.tnd-up, .tnd-dn').forEach((e) => { e.classList.remove('tnd-up', 'tnd-dn'); if (!e.classList.length) e.removeAttribute('class'); });
  root.querySelectorAll('svg.wg-spark, .wg-bars').forEach((e) => { [...e.classList].filter((c) => /^i-/.test(c)).forEach((c) => e.classList.remove(c)); });   // the colour of a chart follows its change (WG-09), the oracle drew it by the intent
  root.querySelectorAll('.wg-sml').forEach((e) => { e.classList.remove('wg-sml'); });   // WG-11: the KPI and stat cards do not use wg-sml (KpiCompact); the widgets that keep it keep it on both sides
}

// DS 2.139 (DA-02, DA-03, owner 2026-11-19): what a customer holds is read from the catalogue, product by product, so the oracle's six classes are masked on both sides: the count on the tabs Products (Customer 360) and Portfolio (Opportunity detail), the bar and the legend of the side panel
// of Customer 360, and the rows of the portfolio table of the Opportunity detail. The tabs themselves and their place are still compared; the holdings are guarded in tests/unit/rules/portfolio.rules.test.tsx.
let HOLD_TABS: Set<string> | null = null;
const holdTabs = (): Set<string> => (HOLD_TABS ??= new Set([dictionaries.en, dictionaries.id].flatMap((d) => ['ct.products', 'det.pf'].map((k) => (d as Record<string, string>)[k]!).filter(Boolean))));
function maskHoldings(root: ParentNode): void {
  root.querySelectorAll('button[role="tab"]').forEach((b) => { const l = b.querySelector(':scope > span:first-child')?.textContent ?? ''; if (holdTabs().has(l)) b.querySelectorAll('.chp-c').forEach((c) => c.remove()); });
  root.querySelectorAll('.c3bar, .c3leg').forEach((e) => { e.replaceChildren(); e.removeAttribute('aria-label'); });
  root.querySelectorAll('.odbody table').forEach((tb) => { if (tb.querySelector('th.num') && /alloc|alokasi/i.test(tb.querySelector('thead')?.textContent ?? '')) tb.querySelector('tbody')?.replaceChildren(); });
}

// DS 2.141 (RC-14, owner 2026-11-19): the switches of the recommendations of a rule are a block for each asset class of the catalogue; the oracle has one flat list of the keys of the type. The list is left out on both sides (the switches are guarded in tests/unit/rules/candidates.rules.test.tsx).
function maskRecSwitches(root: ParentNode): void {
  root.querySelectorAll('.sbstack').forEach((e) => { if (e.querySelector('[data-rec-class]')) e.remove(); });
  root.querySelectorAll('.srl').forEach((e) => { if (e.querySelector('[id^="srd-rec-"], x-opt')) e.remove(); });
}

/** Rule RL-02 (owner decision 2026-11-19): a Branch Manager approves and an Administrator publishes, so what the oracle (the prototype) shows for the Administrator's decision is not there any more. Removed from both sides:
 *  the status "Approved" in a filter, and the Home reminder of the decision (the Administrator's proposals in the oracle, the approved rules to publish now). The rest of the page is still compared. */
function foldApproval(root: ParentNode) {
  root.querySelectorAll('option[value="approved"]').forEach((o) => o.remove());
  root.querySelectorAll('.dsx').forEach((x) => { const l = x.querySelector('.dsl')?.textContent ?? ''; if (/PIC-01|DOT-01/.test(l) || l.includes('tr-act') || /Relationship Manager with certifications|Relationship Manager dengan sertifikasi/.test(l)) x.remove(); });   // PC-06 (2026-11-23): the example of the card of an RM with certifications is not in the oracle;    // the Design page example of the row that waits for an action
  root.querySelectorAll('.dsh').forEach((x) => { if (['Row that waits for an action', 'Baris yang menunggu tindakan'].includes(x.textContent?.trim() ?? '')) x.remove(); });
  /** Rule AR-06 (2026-11-20): the column Area of the table of Signal rules, its item in the drawers of columns and filters, the row Area of the Proposal card and the field Area of the editor; the oracle has none of them. */
  root.querySelectorAll('table').forEach((tb) => {
    const ths = [...tb.querySelectorAll('thead th')], k = ths.findIndex((h) => ['Area'].includes((h.textContent ?? '').trim()));
    if (k < 0) return; ths[k]!.remove(); tb.querySelectorAll('tbody tr').forEach((r) => { const c = r.children[k]; if (c) c.remove(); });
  });
  root.querySelectorAll('.sec').forEach((x) => { if (['Area'].includes((x.querySelector('.fw6')?.textContent ?? '').trim())) x.remove(); });
  root.querySelectorAll('.drawer .db label, .drawer .db .chk').forEach((x) => { if ((x.textContent ?? '').trim() === 'Area') (x.closest('.chk, label') ?? x).remove(); });
  root.querySelectorAll('.dr').forEach((x) => { if ((x.querySelector('.k, .dk, :scope > *:first-child')?.textContent ?? '').trim() === 'Area') x.remove(); });
  root.querySelectorAll('[id^="srd-area"]').forEach((x) => x.closest('.fld')?.remove());
  root.querySelectorAll('.srna').forEach((x) => x.remove());   // rule AC-02 (2026-11-20): the line of the action of the person in the status cell
  root.querySelectorAll('tr.tr-act').forEach((x) => { x.classList.remove('tr-act'); if (!x.getAttribute('class')) x.removeAttribute('class'); });
  root.querySelectorAll('.srtabs [role="tab"]').forEach((x) => { if (['Needs my action', 'Perlu tindakan saya'].some((t) => (x.textContent ?? '').includes(t))) x.remove(); });   // the tab Needs my action (AC-01)
  root.querySelectorAll('.srps').forEach((x) => x.remove());   // the flow of the proposal has a fourth step, Approved
  const BTN = ['Reject', 'Publish', 'Approve', 'Propose', 'Resubmit', 'Tolak', 'Terbitkan', 'Setujui', 'Usulkan', 'Ajukan ulang'];   // who may reject, approve or publish moved from the Administrator to the Branch Manager and the Administrator
  root.querySelectorAll('button[aria-label]').forEach((x) => { if (BTN.includes(x.getAttribute('aria-label') ?? '')) x.remove(); });
  root.querySelectorAll('.card').forEach((c) => { const h = c.querySelector(':scope > .ch h2, :scope > .ch h3, :scope > h2, :scope > h3, :scope > .ch .t')?.textContent?.trim() ?? ''; if (['Decision', 'Keputusan'].includes(h) || (['Publish', 'Terbitkan'].includes(h) && c.querySelector('#srv-reason, .rw') !== null && !c.querySelector('table'))) c.remove(); });
  const T = ['Proposals waiting for your decision', 'Approved rules waiting to be published', 'Usulan menunggu keputusan Anda', 'Rule yang disetujui, menunggu diterbitkan'];
  root.querySelectorAll('.rem').forEach((r) => { const ti = r.querySelector('.rt, .t, b, strong')?.textContent ?? r.textContent ?? ''; if (T.some((x) => ti.includes(x))) r.remove(); });
}

/** Rules RV-01 (2026-11-20): the five columns of the team table of Analytics (AUM, the two revenues, through Kora, without Kora) and their switches in the drawer of columns; the oracle has none of them. */
const RM_MONEY = ['AUM', 'Revenue (estimate)', 'Revenue (bank figure)', 'Through Kora', 'Without Kora', 'Pendapatan (perkiraan)', 'Pendapatan (angka bank)', 'Lewat Kora', 'Tanpa Kora'];
/** Rule WG-16 (2.164.0, owner 2026-11-23): the KPI card is the icon card (icon tile, label and number, then the change and the note); the oracle draws the plain card (label, number, note). The icon card is folded back to the plain card, so the label, the number, the note and the sparkline are still compared. */
function foldKpiIcon(root: ParentNode) {
  /** Rule CD-30 (2.165.0): the label of a KPI or stat card is one line (the class `wg-t1`) and its whole text is its title; the oracle has neither. */
  root.querySelectorAll('.wg-t1').forEach((e) => { e.classList.remove('wg-t1'); e.removeAttribute('title'); if (!e.getAttribute('class')) e.removeAttribute('class'); });
  root.querySelectorAll('.kpi .l[title], .stat .nv .l[title]').forEach((e) => e.removeAttribute('title'));
  /** Rule DT-19 (2.165.0): the small tabs of the entity panel of a detail page are segmented by themselves (same look: a tab bar inside a card already was); the oracle has no `t-seg` class there. */
  root.querySelectorAll('.cpanel .tabs.t-seg').forEach((e) => e.classList.remove('t-seg'));
  root.querySelectorAll('.kpi.kpi-dl').forEach((k) => {
    const l = k.querySelector(':scope > .kpi-top > .kpi-tx > .l'), n = k.querySelector(':scope > .kpi-top > .kpi-tx > .n'), ft = k.querySelector(':scope > .kpi-ft'), note = ft?.querySelector(':scope > .mut') ?? null, dl = ft?.querySelector(':scope > .dlt') ?? null;
    if (!l || !n) return;
    const rest = [...k.children].filter((c) => !c.classList.contains('kpi-top') && !c.classList.contains('kpi-ft'));
    if (dl) { const last = n.lastChild; if (last && last.nodeType === 3) last.textContent += ' '; else n.append(' '); n.append(dl); }
    k.className = k.className.replace(/\bkpi-dl\b\s*/, '').trim();
    k.replaceChildren(l, n, ...(note ? [note] : []), ...rest);
  });
}
function foldRmMoney(root: ParentNode) {
  /** Marketing was removed (2026-11-20): the Home of a Branch Manager has no engagement request (the second item of the hero, the card, the reminder); the oracle has them. */
  /** Ratih Anggraeni (Marketing) left the directory on 2026-11-20: her old entries show the name without an avatar. */
  root.querySelectorAll('.dsx').forEach((x) => { if (/BriefRow|Engagement brief row|Baris engagement brief/.test(x.textContent ?? '') && (x.textContent ?? '').length < 2000) x.remove(); });   // the Design page example of the brief row (Marketing was removed on 2026-11-20)
  root.querySelectorAll('.alog-i .pcx-ta[data-user="Ratih Anggraeni"]').forEach((x) => x.remove());   // the avatar with the card trigger of the oracle
  root.querySelectorAll('.alog-i').forEach((r) => { [...r.childNodes].forEach((n) => { if (n.nodeType === 3 && (n.textContent ?? '').trim() === 'Ratih Anggraeni') n.remove(); else if (n.nodeType === 1 && (n as Element).classList.contains('hav') && (n.textContent ?? '').trim() === 'RA') n.remove(); }); });
  root.querySelectorAll('[data-testid="role-mkt"]').forEach((x) => x.remove());   // the role switcher has no Marketing
  root.querySelectorAll('.mini').forEach((x) => { if ((x.querySelector('.mh .ic')?.textContent ?? '') === 'outbox') x.remove(); });
  root.querySelectorAll('.card').forEach((c) => { const h = c.querySelector(':scope > .ch h2, :scope > .ch h3, :scope > h2, :scope > h3, :scope > .ch .t')?.textContent?.trim() ?? ''; if (['Engagement requests', 'Request engagement'].includes(h)) c.remove(); });
  root.querySelectorAll('.li').forEach((r) => { if (r.querySelector('.m > .t')?.textContent?.trim() === 'Marketing' && /menus? · \d+ (permissions|izin)/.test(r.textContent ?? '')) r.remove(); });   // the row of the role Marketing in the role list of the Administrator Home
  root.querySelectorAll('.rem').forEach((r) => { const ti = r.querySelector('.rt, .t, b, strong')?.textContent ?? r.textContent ?? ''; if (['Requests to review', 'Permintaan untuk ditinjau'].some((x) => ti.includes(x))) r.remove(); });
  /** Rule VC-01 (2026-11-20): the warning of Take Action when the RM does not hold the certification of the product, and the row Certifications of the card of an RM; the oracle has none. */
  root.querySelectorAll('.al.i-warning').forEach((x) => { if (/certification for this product|sertifikasi untuk produk ini/.test(x.textContent ?? '')) x.remove(); });
  root.querySelectorAll('table#ktbl-r').forEach((tb) => {
    const ths = [...tb.querySelectorAll('thead th')], ks = ths.map((h, i) => (RM_MONEY.includes((h.textContent ?? '').trim()) ? i : -1)).filter((i) => i >= 0).reverse();
    ks.forEach((k) => { ths[k]!.remove(); tb.querySelectorAll('tbody tr').forEach((r) => { r.children[k]?.remove(); }); });
  });
  root.querySelectorAll('.drawer .db label').forEach((x) => { if (RM_MONEY.includes((x.textContent ?? '').trim()) && x.querySelector('input[id^="col-"]')) (x.closest('.sw, .fld') ?? x).remove(); });
}

// DS 2.156 (HM-04, owner 2026-11-22): the hero of the RM Home is a white card with a chart where the oracle has the card with the mascot; that card is left out on both sides (the rest of the hero, the two cards on its right, is still compared; the card is guarded in tests/unit/rules/homechart.rules.test.tsx).
/** HM-04 (2026-11-23): the hero of every role is a card with a chart and nothing beside it; the oracle's hero (mascot card plus side cards) is not compared. */
/** AS-01, AS-04 (2026-12-01): the oracle's card My Tasks is read as Activities after the fold of the menu name, and the app's card is To do. The cards My Tasks (everything not done), Follow-ups and Overdue of the Activities page are not the oracle's (open only, and a card each for the follow-ups and the overdue); both are left out on both sides, the other cards (Total, Completed, Overdue) are still compared. Guarded in tests/unit/rules/mytasks.rules.test.tsx. */
function maskActStats(root: ParentNode): void {
  if (!root.querySelector('#atbl, #aq')) return;   // only on the Activities page: Analytics has stat cards named Overdue too
  root.querySelectorAll('.stats > button.stat, .stats > .stat').forEach((b) => { const l = b.querySelector('.l')?.textContent?.trim() ?? ''; if (['To do', 'Perlu dikerjakan', 'Activities', 'Aktivitas', 'Follow-ups', 'Overdue', 'Tindak Lanjut', 'Terlambat'].includes(l)) b.remove(); });
}
/** TB-33 (2026-11-23): the cells Activity and Opportunity of the Activities table are cut in the middle (a `.tcl` with the `.mid` markup); the oracle has the plain text, so the cut markup is folded back to the text, and the conflict badge back to the title line. */
function maskActCells(root: ParentNode): void {
  root.querySelectorAll('table#atbl .tcl').forEach((w) => {
    const a = w.querySelector('a.btn'), full = w.querySelector('[title]')?.getAttribute('title') ?? a?.getAttribute('title') ?? w.textContent ?? '';
    if (a) { a.removeAttribute('title'); a.textContent = full; w.replaceWith(a); } else { const d = document.createElement('div'); d.textContent = full; const cell = w.closest('td'); const bdg = cell?.querySelector('.mut [class*="bdg"]'); if (bdg) { const m = bdg.parentElement!; d.textContent = full + ' '; d.append(bdg); const last = m.lastChild; if (last && last.nodeType === 3) last.textContent = last.textContent!.replace(/\s+$/, ''); } w.replaceWith(d); }
  });
}
/** SM-01 to SM-04 (2026-11-24): the schedule panel of the drawers that pick a time (duration, the day of the RM, the warnings) and the notes in the start times; the oracle has none, so they are left out on both sides. */
function maskSchedule(root: ParentNode): void {
  root.querySelectorAll('[data-sm], #aview').forEach((e) => e.remove());   // SM-06: the view toggle (table, week) of the Activities toolbar is new
  const HINT: [string, string][] = [['Must be today or later. If the time overlaps another activity, a warning shows it.', 'Must be today or later. A time slot already taken by the assignee is rejected.'], ['Harus hari ini atau setelahnya. Bila waktunya bertabrakan dengan aktivitas lain, sebuah peringatan menunjukkannya.', 'Harus hari ini atau setelahnya. Slot waktu yang sudah dipakai penerima tugas akan ditolak.']];   // hint.dt: a conflict is a warning now (SM-02)
  root.querySelectorAll('[data-tip], [aria-label]').forEach((e) => { for (const [n, o] of HINT) for (const at of ['data-tip', 'aria-label']) if (e.getAttribute(at) === n) e.setAttribute(at, o); });
}
function maskHeroCard(root: ParentNode): void { root.querySelectorAll('.ph.hero').forEach((e) => e.remove()); }

/** PIC-01 and DOT-01 (owner 2026-12-14): the picture of a person in place of the initials, and the drawn middle dot (`kr-*`) in place of the written one. Both are folded away on both sides: the avatar is left empty, the dot is read as its text. Guarded by tests/unit/rules/avatar.rules and dots.rules. */
export function foldPicturesAndDots(root: ParentNode): void {
  root.querySelectorAll('.av, .hav, .c3av').forEach((a) => {
    const keep = a.querySelector('.c3st'), ic = a.querySelector('.ic');
    if (ic) return;   // the system avatar has an icon, unchanged
    a.replaceChildren(...(keep ? [keep] : [])); a.removeAttribute('aria-hidden');
    a.setAttribute('class', (a.getAttribute('class') ?? '').split(' ').filter((c) => c !== 'avp' && !c.startsWith('avp-')).join(' '));
  });
  root.querySelectorAll('kr-d').forEach((d) => d.remove());
  root.querySelectorAll('kr-t, kr-sep, kr-dots').forEach((e) => e.replaceWith(...e.childNodes));
  (root as Node).normalize();
}

export function canon(html: string): string {
  const t = document.createElement('template');
  t.innerHTML = foldAsgRows(normOs(legacyVars(html))).replace(/Late follow-up|Tindak lanjut terlambat|lateFollowup/g, (m) => (m === 'Late follow-up' ? 'Overdue' : m === 'Tindak lanjut terlambat' ? 'Terlambat' : 'overdue')).replace(/data-order="1\.5"/g, 'data-order="1"').replace(/(Activities|Aktivitas) › (Overdue|Follow-ups|Terlambat|Tindak Lanjut|To do|Perlu dikerjakan|My Tasks|Team Tasks|Tugas Saya|Tugas Tim)/g, (_m, a: string) => a + ' › ' + (a === 'Activities' ? 'My Tasks' : 'Tugas Saya'));   // AS-01 (2026-12-01): the links of the Analytics insights to the tabs Overdue and Follow-ups of Activities now read My Tasks (the tabs are part of it)
  // AS-03 (2026-12-01): the status Late follow-up is the oracle's Overdue (the first replace, and its sort value 1.5, back to 1).   // DS 2.79: a custom property is read back with its old name wherever it is written (style, svg attributes)
  foldPicturesAndDots(t.content);
  foldApproval(t.content);
  foldRmMoney(t.content);
  foldKpiIcon(t.content);
  dropDetailHints(t.content);
  legacyDetailList(t.content);
  foldPagination(t.content);
  unifyDates(t.content);
  softenNotes(t.content);
  softenBoxNotes(t.content);
  legacyTips(t.content);
  t.content.querySelectorAll('.ic').forEach((i) => { if (i.textContent === 'local_fire_department') i.textContent = 'fiber_new'; });   // DS 1.93 (BD-11, owner 2026-10-26): "new" is a flame; the prototype's golden has fiber_new
  unifyChoices(t.content);
  trendColours(t.content);
  unifyBadges(t.content);
  t.content.querySelectorAll('.dsv > .bdg-c').forEach((b) => { if (['Approved', 'Disetujui'].includes(b.textContent?.trim() ?? '')) b.remove(); });   // the Design page lists every rule status; Approved is new (RL-02, 2026-11-19)
  unifyChips(t.content);
  foldButtonCounts(t.content);
  maskHoldings(t.content);
  maskHeroCard(t.content);
  maskSchedule(t.content);
  maskActCells(t.content);
  maskActStats(t.content);
  maskRecSwitches(t.content);
  return normOsPost(legacyApproval(Array.from(t.content.childNodes).map(walk).join('')));   // the words of the approval flow and of Branch Manager are read back last, so the notes are still found by their current text
}

/** AS-01, AS-03, AS-04 (2026-12-01): the words of the Activities status in a text compared with the oracle: Late follow-up is the oracle's Overdue, and the links to the tabs Overdue, Follow-ups and Team Tasks of Activities read My Tasks. Applied to both sides. */
export const normAs = (s: string): string => normOs(s).replace(/"w":\[[\d.,]+\]/g, '"w":[]').replace(/Team Tasks/g, 'My Tasks').replace(/Tugas Tim/g, 'Tugas Saya').replace(/Late follow-up/g, 'Overdue').replace(/Tindak lanjut terlambat/g, 'Terlambat').replace(/(Activities|Aktivitas) › (Overdue|Follow-ups|Terlambat|Tindak Lanjut|To do|Perlu dikerjakan|My Tasks|Team Tasks|Tugas Saya|Tugas Tim)/g, (_m, a: string) => a + ' › ' + (a === 'Activities' ? 'My Tasks' : 'Tugas Saya'));

/** OS-01 (2026-12-01): there is no Assigned status. The words of the app (the Analytics KPI and stage are Started, and the texts that said New, Assigned or In Progress say New or In Progress) are put in the prototype's words, and the status Assigned of the prototype is read as In Progress (the oracle seed gives those opportunities that status, tests/unit/setup/oracleSeed.ts). Applied to both sides. */
export const normOs = (s: string): string => s
  .replace(/Tab: To do/g, 'Tab: Activities').replace(/Tab: Perlu dikerjakan/g, 'Tab: Aktivitas')
  .replace(/\d+ tasks to do/g, '0 activities due now').replace(/\d+ tugas yang perlu dikerjakan/g, '0 aktivitas jatuh tempo saat ini').replace(/\d+ activities due now/g, '0 activities due now').replace(/\d+ aktivitas jatuh tempo saat ini/g, '0 aktivitas jatuh tempo saat ini')   // the count on the menu is not the oracle's (AS-02)
  .replace(/My Tasks|Team Tasks/g, 'Activities').replace(/Tugas Saya|Tugas Tim/g, 'Aktivitas')
  // AS-05 (2026-12-01): a scheduled action of the RM is a Task (Tugas), the prototype's Activity (Aktivitas); read as the prototype's words on both sides
  .replace(/\ba task\b/g, 'an activity').replace(/\bA task\b/g, 'An activity').replace(/\bTasks\b/g, 'Activities').replace(/\btasks\b/g, 'activities').replace(/\bTask\b/g, 'Activity').replace(/\btask\b/g, 'activity').replace(/\bTugas\b/g, 'Aktivitas').replace(/\btugas\b/g, 'aktivitas')
  .replace(/Sebuah activity/g, 'Sebuah aktivitas')
  .replace(/<option value="assigned">[^<]*<\/option>/g, '')
  .replace(/now Assigned\./g, 'now In Progress.').replace(/berstatus Ditugaskan\./g, 'berstatus Berjalan.')   // the filter of the status has no Assigned
  .replace(/Opportunities started/g, 'Opportunities assigned').replace(/Peluang dimulai/g, 'Peluang ditugaskan')
  .replace(/Detected → Started →/g, 'Detected → Assigned →').replace(/Terdeteksi → Dimulai →/g, 'Terdeteksi → Ditugaskan →')
  .replace(/currently New or In Progress\./g, 'currently New, Assigned or In Progress.').replace(/saat ini Baru atau Berjalan\./g, 'saat ini Baru, Ditugaskan, atau Berjalan.')
  .replace(/high-priority, started and activity-coverage/g, 'high-priority, assigned and activity-coverage').replace(/prioritas tinggi, dimulai, dan cakupan/g, 'prioritas tinggi, penugasan, dan cakupan')
  .replace(/>Started</g, '>Assigned<').replace(/"Started"/g, '"Assigned"').replace(/>Dimulai</g, '>Ditugaskan<').replace(/"Dimulai"/g, '"Ditugaskan"')
  .replace(/>Assigned</g, '>In Progress<').replace(/"Assigned"/g, '"In Progress"').replace(/>Ditugaskan</g, '>Berjalan<').replace(/"Ditugaskan"/g, '"Berjalan"');

/** OS-01 (2026-12-01): a list of the prototype that counts the opportunities by status has a row Assigned next to In Progress; the app has no Assigned, so the oracle's row is added to In Progress and dropped. Applied to both sides (the app's lists have no such row). */
export function foldAsg<T>(v: T): T {
  if (Array.isArray(v)) {
    const a = v.map((x) => foldAsg(x)) as unknown[], isK = (x: unknown, k: string): x is Record<string, unknown> => !!x && typeof x === 'object' && (x as { k?: unknown }).k === k;
    const as = a.find((x) => isK(x, 'assigned')), ip = a.find((x) => isK(x, 'in_progress'));
    if (as && ip && typeof as.n === 'number' && typeof ip.n === 'number') { ip.n += as.n; return a.filter((x) => x !== as) as unknown as T; }
    const out: unknown[] = [];   // rows [label, n] of the same status next to each other (the oracle's Assigned, read as In Progress, and its In Progress): one row, the sum
    for (const x of a) { const l = out[out.length - 1]; const num = (z: unknown): z is number | string => typeof z === 'number' || (typeof z === 'string' && /^\d+$/.test(z));
      if (Array.isArray(x) && Array.isArray(l) && x.length === 2 && l.length === 2 && num(x[1]) && num(l[1]) && typeof x[1] === typeof l[1] && x[0] === l[0] && (x[0] === 'In Progress' || x[0] === 'Berjalan')) l[1] = typeof l[1] === 'number' ? l[1] + (x[1] as number) : String(Number(l[1]) + Number(x[1])); else out.push(x); }
    return out as unknown as T;
  }
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, foldAsg(x)])) as T;
  return v;
}

/** Like `expect(canon(a)).toBe(canon(b))`, and when they differ the message shows where (the first difference with its surroundings), so a long page is not read by eye. */
export function sameCanon(a: string, b: string): void {
  const x = canon(a), y = canon(b); if (x === y) return;
  let k = 0; while (k < Math.min(x.length, y.length) && x[k] === y[k]) k++;
  throw new Error(`differs at ${k}:\n GOT:  ${x.slice(Math.max(0, k - 100), k + 160)}\n WANT: ${y.slice(Math.max(0, k - 100), k + 160)}`);
}

/** OS-01: two table rows In Progress next to each other (the prototype's Assigned, read as In Progress, and its In Progress) are one row with the sum. */
export const foldAsgRows = (h: string): string => h.replace(/(<tr><td[^>]*>(?:In Progress|Berjalan)<\/td><td[^>]*>)(\d+)(<\/td><\/tr>)<tr><td[^>]*>(?:In Progress|Berjalan)<\/td><td[^>]*>(\d+)<\/td><\/tr>/g, (_m, a: string, n: string, c: string, m2: string) => a + String(Number(n) + Number(m2)) + c);

/** OS-01, applied to the canonical page (after the markup is folded): the colour and the icon of the prototype's Assigned are those of In Progress, and the count Need action (the opportunities not started) is not compared, the oracle's Assigned ones are In Progress here. */
export const normOsPost = (s: string): string => s
  .replace(/i-cyan">(In Progress|Berjalan)</g, 'i-purple">$1<').replace(/assignment_ind<\/span>(In Progress|Berjalan)/g, 'autorenew</span>$1')
  .replace(/(<span class="l">(?:Need action|Perlu tindakan)<\/span><span class="n">)\d+/g, '$1X');

/** OS-01: the chart of the opportunities by status of the prototype has a column Assigned (and its colour); the app has none, so the column is added to In Progress and dropped. */
export function foldAsgChart<T>(o: T): T {
  const c = JSON.parse(JSON.stringify(o)) as { xaxis?: { categories?: string[] }; series?: { data: number[] }[]; colors?: string[] };
  const cats = c.xaxis?.categories, ia = cats ? cats.findIndex((x) => x === 'Assigned' || x === 'Ditugaskan') : -1, ip = cats ? cats.findIndex((x) => x === 'In Progress' || x === 'Berjalan') : -1;
  if (!cats || ia < 0 || ip < 0) return c as unknown as T;
  c.series?.forEach((s) => { s.data[ip] = (s.data[ip] ?? 0) + (s.data[ia] ?? 0); s.data.splice(ia, 1); });
  cats.splice(ia, 1); if (c.colors && c.colors.length > ia) c.colors.splice(ia, 1);
  return c as unknown as T;
}
