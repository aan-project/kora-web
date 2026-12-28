// The pages a person keeps open as tabs (rule PT-02). Pure: no React, no storage.
export interface WsTab { key: string; href: string; route: string; title: string }
/** Home included. */
export const MAX_TABS = 8;
export const HOME_TAB: WsTab = { key: 'home', href: '#/home', route: 'home', title: 'Home' };

const withHome = (l: readonly WsTab[]): WsTab[] => (l.some((t) => t.key === 'home') ? [...l] : [HOME_TAB, ...l]);

/** A page that was opened: a new tab at the end, or the tab it already has with its newest address and title. Over the limit the oldest one closes, never Home and never the new one. */
export function openTab(list: readonly WsTab[], tab: WsTab): WsTab[] {
  const l = withHome(list), i = l.findIndex((t) => t.key === tab.key);
  if (i >= 0) l[i] = tab; else l.push(tab);
  while (l.length > MAX_TABS) { const old = l.findIndex((t) => t.key !== 'home' && t.key !== tab.key); l.splice(old, 1); }
  return l;
}
/** `next` is the tab to go to when the closed one was the current page. */
export function closeTab(list: readonly WsTab[], key: string): { list: WsTab[]; next: WsTab | null } {
  const i = list.findIndex((t) => t.key === key);
  if (i < 0 || key === 'home') return { list: [...list], next: null };
  return { list: list.filter((t) => t.key !== key), next: list[i + 1] ?? list[i - 1] ?? HOME_TAB };
}
export const closeOthers = (list: readonly WsTab[], key: string): WsTab[] => list.filter((t) => t.key === 'home' || t.key === key);
export const closeAll = (list: readonly WsTab[]): WsTab[] => list.filter((t) => t.key === 'home');
