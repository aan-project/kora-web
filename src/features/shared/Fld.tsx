// A labelled form field around a control with an optional inline error (an i18n key filled with {n}). It is the `.fld` of the design system (rules FM-12 and FM-25): a `<label>` above the control, the `.hlp` error under it.
// A single component child without an `id` gets one, so the label is tied to the control; a Select also gets the error (the red border, `aria-invalid`, `aria-describedby`).
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Select } from '../../design-system/components/Controls';
import { FieldLabel } from '../../design-system/components/Field';
import { fill } from '../../i18n/fill.ts';

export function Fld({ label, err, hint, req = true, opt, children }: { label: string; err?: string; hint?: string; req?: boolean; opt?: boolean; children: ReactNode }) {
  const { t } = usePrefs(), uid = 'fld-' + (label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x');   // from the label: the same markup on every render, never a counter
  const msg = err ? fill(t(err), { n: 0 }) : '';
  const one = isValidElement(children) && typeof children.type !== 'string' ? (children as ReactElement<{ id?: string; err?: string }>) : null;
  const id = one?.props.id ?? uid;
  const control = one ? cloneElement(one, { ...(one.props.id ? {} : { id }), ...(one.type === Select && msg ? { err: msg } : {}) }) : children;
  return <div className="fld"><label htmlFor={id}><FieldLabel label={label} req={req} opt={opt} hint={hint} /></label>{control}{msg ? <span className="hlp" id={`${id}-d`}>{msg}</span> : null}</div>;
}
