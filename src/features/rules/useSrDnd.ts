// Drag and drop and Alt+Arrow reordering of builder nodes (prototype srDndInit). Document-level listeners, like the prototype;
// the indicator line (.sbdi) and the state classes are plain DOM and disappear on the next render.
import { useEffect, useRef } from 'react';

export interface SrDndApi {
  /** Whether the node may be dropped into the group (srCanDrop). */
  canDrop(id: string, gid: string): boolean;
  /** Move the node into the group at the child index (srMoveNode); a refusal shows its toast. */
  move(id: string, gid: string, idx: number): void;
  /** Alt+ArrowUp / Alt+ArrowDown on a handle (srMoveStep). */
  step(id: string, d: -1 | 1): void;
}

const clear = (): void => {
  document.querySelectorAll('.sbdi').forEach((x) => x.remove());
  document.querySelectorAll('.sbdrag,.sbbad,.sbover').forEach((x) => x.classList.remove('sbdrag', 'sbbad', 'sbover'));
};

export function useSrDnd(api: SrDndApi, on: boolean): void {
  const apiRef = useRef(api); apiRef.current = api;
  useEffect(() => {
    if (!on) return undefined;
    let drag = '', drop: { gid: string; idx: number } | null = null;
    const end = (): void => { drag = ''; drop = null; clear(); };
    const closest = (t: EventTarget | null, sel: string): HTMLElement | null => (t instanceof Element ? (t.closest(sel) as HTMLElement | null) : null);
    const onStart = (e: DragEvent): void => {
      const h = closest(e.target, '[data-drag]'); if (!h) return;
      drag = h.dataset.drag ?? '';
      try { if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag); } } catch { /* ignore */ }
      const n = closest(h, '[data-nid]'); if (n) setTimeout(() => n.classList.add('sbdrag'), 0);
    };
    const onOver = (e: DragEvent): void => {
      if (!drag) return;
      const z = closest(e.target, '.sbk'); if (!z) return;
      document.querySelectorAll('.sbover,.sbbad').forEach((x) => x.classList.remove('sbover', 'sbbad'));
      const gid = z.dataset.gid ?? '';
      if (!apiRef.current.canDrop(drag, gid)) { z.classList.add('sbbad'); try { if (e.dataTransfer) e.dataTransfer.dropEffect = 'none'; } catch { /* ignore */ } return; }
      e.preventDefault(); try { if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; } catch { /* ignore */ }
      z.classList.add('sbover');
      const kids = Array.from(z.children).filter((c) => (c as HTMLElement).dataset.nid && !c.classList.contains('sbdrag'));
      let ref: Element | null = null;
      for (let i = 0; i < kids.length; i++) { const r = kids[i].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { ref = kids[i]; break; } }
      const all = Array.from(z.children).filter((c) => (c as HTMLElement).dataset.nid);
      const real = ref ? all.indexOf(ref) : all.length;
      document.querySelectorAll('.sbdi').forEach((x) => x.remove());
      const d = document.createElement('div'); d.className = 'sbdi'; d.setAttribute('aria-hidden', 'true');
      if (ref) z.insertBefore(d, ref); else z.appendChild(d);
      drop = { gid, idx: real };
    };
    const onDrop = (e: DragEvent): void => {
      if (!drag) return;
      const z = closest(e.target, '.sbk'), dp = drop, id = drag;
      end();
      if (!z || !dp) return;
      e.preventDefault(); apiRef.current.move(id, dp.gid, dp.idx);
    };
    const onKey = (e: KeyboardEvent): void => {
      const h = closest(e.target, '.sbh'); if (!h) return;
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault(); const id = h.dataset.drag ?? '';
        apiRef.current.step(id, e.key === 'ArrowUp' ? -1 : 1);
        setTimeout(() => { const b = document.querySelector('.sbh[data-drag="' + id + '"]') as HTMLElement | null; if (b) b.focus(); }, 0);
      }
    };
    document.addEventListener('dragstart', onStart); document.addEventListener('dragover', onOver); document.addEventListener('drop', onDrop);
    document.addEventListener('dragend', end); document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('dragstart', onStart); document.removeEventListener('dragover', onOver); document.removeEventListener('drop', onDrop);
      document.removeEventListener('dragend', end); document.removeEventListener('keydown', onKey); clear();
    };
  }, [on]);
}
