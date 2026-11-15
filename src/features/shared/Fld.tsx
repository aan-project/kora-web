// Port of fld(): a labelled section around a control with an optional inline error (an i18n key filled with {n}).
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { FieldLabel } from '../../design-system/components/Field';
import { fill } from '../../i18n/fill.ts';

export function Fld({ label, err, hint, req = true, opt, children }: { label: string; err?: string; hint?: string; req?: boolean; opt?: boolean; children: ReactNode }) {
  const { t } = usePrefs();
  return <div className="sec"><span className="fw6"><FieldLabel label={label} req={req} opt={opt} hint={hint} /></span>{children}{err ? <span className="hlp">{fill(t(err), { n: 0 })}</span> : null}</div>;
}
