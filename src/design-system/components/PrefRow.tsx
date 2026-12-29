// A setting row (rule PP-10): the title and an optional description at the left, the control at the right; `onOpen` makes the row a button that opens another screen (icon, title, chevron);
// `stack` puts the control under the text (a wide control such as ThemeCards).
import type { ReactNode } from 'react';
import { InfoTooltip } from './Hints';
import { Icon } from './Icon';

export interface PrefRowProps { title: string; desc?: string; hint?: string; icon?: string; stack?: boolean; onOpen?: () => void; testId?: string; children?: ReactNode }

export function PrefRow({ title, desc, hint, icon, stack, onOpen, testId, children }: PrefRowProps) {
  const body = <>
    {icon ? <Icon name={icon} /> : null}
    <span className="prow-t"><span className="prow-n">{title}{hint ? <InfoTooltip text={hint} /> : null}</span>{desc ? <span className="mut">{desc}</span> : null}</span>
  </>;
  if (onOpen) return <button type="button" className="prow prow-open" data-testid={testId} onClick={onOpen}>{body}<Icon name="chevron_right" /></button>;
  return <div className={`prow${stack ? ' prow-stack' : ''}`} data-testid={testId}>{body}<div className="prow-c">{children}</div></div>;
}
