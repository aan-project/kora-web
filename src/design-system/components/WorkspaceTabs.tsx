// The bar of the pages a person keeps open (rules PT-02, PT-03; added with the owner's permission of 2026-12-28, PR-04). It is navigation, so each tab is a link with `aria-current`, not a `tab` of a tab list
// (that is `Tabs`, which switches views of one object). Presentation only: the list, the current page and what a close does come from the caller.
import { useEffect, useRef, useState } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

export interface WorkspaceTabItem { key: string; href: string; label: string; icon?: string; /** cannot be closed */ pinned?: boolean; /** has input that is not saved */ dirty?: boolean }
export interface WorkspaceTabsText { aria: string; close: (name: string) => string; menu: string; open: string; closeThis: string; closeOthers: string; closeAll: string; unsaved: string }
export interface WorkspaceTabsProps {
  items: readonly WorkspaceTabItem[]; active: string; text: WorkspaceTabsText;
  onClose(key: string): void; onCloseOthers(): void; onCloseAll(): void;
}

export function WorkspaceTabs({ items, active, text, onClose, onCloseOthers, onCloseAll }: WorkspaceTabsProps) {
  const [open, setOpen] = useState(false), list = useRef<HTMLUListElement>(null);
  const cur = items.find((i) => i.key === active);
  // the current tab stays in view in a bar that does not fit
  // only the list scrolls sideways to the current tab: `scrollIntoView` would also scroll the page (the example on the Design page)
  useEffect(() => {
    const ul = list.current, a = ul?.querySelector('[aria-current="page"]')?.parentElement;
    if (!ul || !a) return;
    const u = ul.getBoundingClientRect(), r = a.getBoundingClientRect();
    if (r.left < u.left) ul.scrollLeft -= u.left - r.left; else if (r.right > u.right) ul.scrollLeft += r.right - u.right;
  }, [active, items.length]);
  useEffect(() => {
    if (!open) return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [open]);
  const item = (label: string, icon: string, run: () => void, off = false) => (
    <button type="button" role="menuitem" className="btn b-transparent i-neutral s-md" disabled={off || undefined} onClick={() => { setOpen(false); run(); }}><Icon name={icon} />{label}</button>
  );
  return (
    <nav className="wst" aria-label={text.aria} data-testid="workspace-tabs">
      <ul className="wst-l" ref={list}>
        {items.map((t) => (
          <li key={t.key} className={`wst-i${t.key === active ? ' on' : ''}${t.pinned ? ' pin' : ''}`}>
            <a className="wst-a" href={t.href} aria-current={t.key === active ? 'page' : undefined} title={t.label}>
              {t.icon ? <Icon name={t.icon} /> : null}<span className="wst-t">{t.label}</span>
              {t.dirty ? <><span className="wst-d" aria-hidden="true" /><span className="sr-only">{text.unsaved}</span></> : null}
            </a>
            {t.pinned ? null : <Button icon="close" type="transparent" intent="neutral" size="sm" aria={text.close(t.label)} onClick={() => onClose(t.key)} />}
          </li>
        ))}
      </ul>
      <div className="wst-m">
        <Button icon="more_horiz" type="transparent" intent="neutral" size="md" aria={text.menu} title={text.menu} expanded={open} onClick={() => setOpen((o) => !o)} />
        {open ? (
          <>
            <div className="upop-scrim" aria-hidden="true" onClick={() => setOpen(false)} />
            <div className="pop wst-pop" role="menu" aria-label={text.menu}>
              <div className="wst-cap" role="presentation">{text.open}</div>
              {items.map((t) => <a key={t.key} role="menuitem" className={`btn b-transparent i-${t.key === active ? 'brand' : 'neutral'} s-md`} href={t.href} onClick={() => setOpen(false)}>{t.icon ? <Icon name={t.icon} /> : null}<span className="wst-t">{t.label}</span></a>)}
              <hr />
              {item(text.closeThis, 'close', () => onClose(active), !cur || !!cur.pinned)}
              {item(text.closeOthers, 'tab_unselected', onCloseOthers, !items.some((t) => !t.pinned && t.key !== active))}
              {item(text.closeAll, 'clear_all', onCloseAll, !items.some((t) => !t.pinned))}
            </div>
          </>) : null}
      </div>
    </nav>
  );
}
