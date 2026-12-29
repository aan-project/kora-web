// Interface theme (rule PP-11): Auto, Light or Dark as cards with a small picture of the app; native radios, so the arrows of the keyboard move between them.
import { Icon } from './Icon';

export type ThemeChoice = 'system' | 'light' | 'dark';
export interface ThemeCardsProps { id: string; aria: string; val: ThemeChoice; items: readonly (readonly [ThemeChoice, string])[]; onChange: (v: ThemeChoice) => void }

const Pane = ({ mode }: { mode: 'light' | 'dark' }) => <span className={`thc-p ${mode}`} data-theme={mode === 'dark' ? 'dark' : undefined}><i /><i /><i /></span>;

export function ThemeCards({ id, aria, val, items, onChange }: ThemeCardsProps) {
  return (
    <div className="thc" id={id} role="radiogroup" aria-label={aria}>
      {items.map(([v, label]) => (
        <label key={v} className={`thc-i${val === v ? ' on' : ''}`}>
          <input type="radio" className="sr-only" name={id} value={v} checked={val === v} onChange={() => onChange(v)} />
          <span className="thc-pv" aria-hidden="true">{v === 'system' ? <><Pane mode="light" /><Pane mode="dark" /></> : <Pane mode={v} />}{val === v ? <span className="thc-ck"><Icon name="check" /></span> : null}</span>
          <span className="thc-n">{label}</span>
        </label>
      ))}
    </div>
  );
}
