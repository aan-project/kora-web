// A setting row (rule PP-10): the title and an optional description at the left, the control at the right; `stack` puts the control under the text (a wide control such as ThemeCards).
// A row that opens another screen is not this component: it is the list row (`.li`).
import type { ReactNode } from 'react';
import { InfoTooltip } from './Hints';
import { Icon } from './Icon';

export interface PrefRowProps { title: string; desc?: string; hint?: string; icon?: string; stack?: boolean; children?: ReactNode }

export function PrefRow({ title, desc, hint, icon, stack, children }: PrefRowProps) {
  return (
    <div className={`prow${stack ? ' prow-stack' : ''}`}>
      {icon ? <Icon name={icon} /> : null}
      <span className="prow-t"><span className="prow-n">{title}{hint ? <InfoTooltip text={hint} /> : null}</span>{desc ? <span className="mut">{desc}</span> : null}</span>
      <div className="prow-c">{children}</div>
    </div>
  );
}
