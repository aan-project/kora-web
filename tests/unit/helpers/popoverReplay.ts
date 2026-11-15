// Replays a scenario of baseline/golden/form-popovers.json against the REAL React components and returns snapshots in the oracle's shape.
// Used by tests/unit/formPopovers.test.tsx (jsdom, via RTL act) and by the sandbox Chromium harness (plain DOM + wait).
export interface Scenario { id: string; fields: { comp: string; args: Record<string, unknown> }[]; actions: (string | number)[][]; lang: string; result: Snap[] }
export interface Snap { html: string[]; vals: string[]; act: string; ds: { from: string | null; to: string | null; val: string | null; cc: string | null }[] }
export interface Env {
  /** Render the scenario's fields as children of one container and return it. */
  mount(fields: Scenario['fields']): HTMLElement;
  /** Run DOM work so that React has flushed (RTL act, or a wait in a plain browser). */
  run(fn: () => void): Promise<void>;
}

export function snap(root: HTMLElement): Snap {
  const fl = Array.from(root.children) as HTMLElement[];
  const html = fl.map((f) => { const c = f.cloneNode(true) as HTMLElement; c.querySelectorAll('.dt-n').forEach((x) => x.remove()); c.querySelectorAll('.fpop-fix').forEach((w) => w.replaceWith(...Array.from(w.childNodes)));   // DS 2.81: the popover has a wrapper that places it; the oracle has none
     c.querySelectorAll('input').forEach((i) => i.removeAttribute('value')); return c.outerHTML; });
  const vals = Array.from(root.querySelectorAll<HTMLInputElement>('input:not(.dt-n)')).map((i) => i.value);   // the hidden ISO input of the DateField (DS 2.81) is not a field of the oracle
  const a = document.activeElement as HTMLElement | null;
  const act = a && a !== document.body ? a.tagName.toLowerCase() + '#' + a.id + '.' + a.className + '|' + a.getAttribute('aria-label') + '|' + (a.textContent || '').trim().slice(0, 24) : 'body';
  const ds = fl.map((f) => ({ from: f.dataset.from ?? null, to: f.dataset.to ?? null, val: f.dataset.val ?? null, cc: f.dataset.cc ?? null }));
  return { html, vals, act, ds };
}

const setValue = (el: HTMLInputElement, v: string) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); };

/** The recorded actions name the prototype's selectors; the interactive tags are the Chip since DS 1.91 (`.fsg` is `.chp`, `.chip` is `.chp-r`), so the selector is translated, the recorded behaviour is not. */
const legacy = (sel: string): string => sel.replace(/\.fsg\b/g, '.chp').replace(/\.chip\b/g, '.chp-r');

export async function replay(s: Scenario, env: Env): Promise<Snap[]> {
  const root = env.mount(s.fields);
  const out = [snap(root)];
  for (const a of s.actions) {
    const k = a[0] as string;
    await env.run(() => {
      if (k === 'click') { const el = root.querySelectorAll<HTMLElement>(legacy(a[1] as string))[(a[2] as number) || 0]; if (!el) throw new Error('no ' + a[1]); el.click(); }
      else if (k === 'key') { const el = root.querySelectorAll<HTMLElement>(legacy(a[1] as string))[(a[3] as number) || 0]; if (!el) throw new Error('no ' + a[1]); el.focus(); el.dispatchEvent(new KeyboardEvent('keydown', { key: a[2] as string, bubbles: true, cancelable: true })); }
      else if (k === 'type') { const el = root.querySelector<HTMLInputElement>(legacy(a[1] as string)); if (!el) throw new Error('no ' + a[1]); el.focus(); setValue(el, a[2] as string); el.dispatchEvent(new Event('input', { bubbles: true })); }
      else if (k === 'outside') document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      else if (k === 'esc') (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      else throw new Error('action ' + k);
    });
    out.push(snap(root));
  }
  return out;
}

/** Documented deviation D1: after a calendar preset the prototype re-draws the popover and focus falls to <body>; React keeps the button, which keeps focus. */
export const focusNotCompared = (a: (string | number)[]): boolean => a[0] === 'click' && a[1] === '.dpp .fsg';
