// RowSummaryLayout and RowSummaryPanel (rules RSM-01 to RSM-03, owner decision 2026-12-16): the panel at the right of a list table that holds the details and ALL the actions of the row that was clicked
// (the column Action of the table is then not drawn). The page decides what a row shows; the panel gives the frame: the header (the name, the id and the badges, with a Close button and a border below), then a list of
// label and value and the actions stacked at full width. The layout puts the table and the panel side by side; without a panel it is the table alone.
import { useEffect, useRef, type ReactNode } from 'react';
import { dots } from './DotText';
import { Button } from './Button';
import { DetailItem, DetailList } from './DetailList';
import { useEscapeClose } from './escapeStack';

/** `on` = the person turned the Row summary on: the table stays in the same wrapper whether a row is open or not, so opening a row does not rebuild the table. Off, the table is drawn as it always was (no wrapper). */
export function RowSummaryLayout({ on = true, panel, children }: { on?: boolean; panel?: ReactNode; children: ReactNode }) {
  if (!on) return <>{children}</>;
  return <div className={`rsm-lay${on ? ' rsm-on' : ''}`}><div className="rsm-main">{children}</div>{panel}</div>;
}

export interface RowSummaryPanelProps {
  /** the title of the card, Overview */ title: string;
  /** the name of the row (a customer, a rule) */ name: ReactNode;
  /** the id and the kind, one line */ sub?: ReactNode;
  /** the badges of the row (priority, status) */ badges?: ReactNode;
  /** the label and the value of each line */ items: readonly (readonly [string, ReactNode])[];
  /** the actions of the row, in the order the table had them: `Button` with `full`, the main one filled, the others outlined */ actions?: ReactNode;
  onClose: () => void; closeLabel: string;
  /** a page that opened the panel from a click sets this: on a narrow screen the panel is under the table and is brought into view */ reveal?: boolean;
}
export function RowSummaryPanel({ title, name, sub, badges, items, actions, onClose, closeLabel, reveal }: RowSummaryPanelProps) {
  useEscapeClose(onClose, 0);   // below the drawers and dialogs: Escape closes the one on top first
  const box = useRef<HTMLElement>(null);
  // the card is never taller than what is left of the window under its own top (it sticks 16px under the top once the page is scrolled)
  useEffect(() => {
    if (!reveal) return undefined;   // the example on the Design page is static: a height that follows the scroll would shift the page under a smooth scroll
    const fit = () => { const el = box.current; if (!el || window.matchMedia?.('(max-width:1100px)').matches) { if (el) el.style.maxHeight = ''; return; } el.style.maxHeight = Math.max(240, window.innerHeight - Math.max(16, el.getBoundingClientRect().top) - 16) + 'px'; };
    fit(); window.addEventListener('scroll', fit, true); window.addEventListener('resize', fit);
    return () => { window.removeEventListener('scroll', fit, true); window.removeEventListener('resize', fit); };
  }, [reveal]);
  useEffect(() => { if (reveal && window.matchMedia?.('(max-width:1100px)').matches) box.current?.scrollIntoView?.({ block: 'nearest' }); }, []);   // narrow screen: the panel is under the table, bring it into view
  return (
    <aside className="card rsm-p" ref={box} aria-label={title} data-testid="row-summary">
      <div className="ch rsm-h">
        <div className="rsm-t"><div className="rsm-n">{dots(name)}</div>{sub ? <span className="mut">{dots(sub)}</span> : null}{badges ? <div className="rsm-b">{badges}</div> : null}</div>
        <Button icon="close" type="transparent" intent="neutral" size="sm" aria={closeLabel} title={closeLabel} onClick={onClose} testid="row-summary-close" />
      </div>
      <div className="cb">
        <DetailList layout="rows">{items.map(([l, v]) => <DetailItem key={l} label={l}>{dots(v)}</DetailItem>)}</DetailList>
        {actions ? <div className="rsm-a" data-testid="row-summary-actions">{actions}</div> : null}
      </div>
    </aside>
  );
}
