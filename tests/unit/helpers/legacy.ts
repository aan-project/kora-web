// DS 2.79 (rule DS-26): the custom properties got names that can be read (`--color-text-secondary`, `--int-def`, `--seg-n`, ...). The oracle goldens (the prototype's CSS and markup) keep the old ones,
// so a text that is compared with an oracle is read back with the old names first.
const PAIRS: readonly (readonly [string, string])[] = [
  ['--color-text-primary', '--color-foreground-neutral-default'], ['--color-text-secondary', '--color-foreground-neutral-subtle-4'], ['--color-text-tertiary', '--color-foreground-neutral-subtle-3'], ['--color-text-muted', '--color-foreground-neutral-subtle-2'],
  ['--color-text-faint', '--color-foreground-neutral-subtle-1'], ['--color-text-white', '--color-foreground-neutral-inverse-white'], ['--color-text-black', '--color-foreground-neutral-inverse-black'],
  ['--ff', '--font'], ['--fw-shift', '--fwd'], ['--page-pad', '--pad'], ['--color-scrim', '--scrim'],
  ['--int-def', '--x-def'], ['--int-hov', '--x-h'], ['--int-prs', '--x-p'], ['--int-fg', '--x-fg'], ['--int-bd', '--x-bd'], ['--int-sub', '--x-sub'], ['--int-on', '--x-on'],
  ['--card-gap', '--cbg'], ['--drawer-pad', '--dbp'], ['--hero-l', '--ds-l'], ['--hero-w', '--ds-w'], ['--hero-h', '--dsh'], ['--dlg-fg', '--f'], ['--dlg-glow', '--g'], ['--frozen-r', '--fa'], ['--tbl-row-h', '--rh'], ['--tbl-row-pad', '--rp'], ['--tbl-head-pad', '--hp'],
  ['--seg-n', '--n'], ['--seg-from', '--p'], ['--seg-to', '--i'], ['--ring-sz', '--sz'], ['--ring-th', '--th'], ['--ring-v', '--v'], ['--sign-glow', '--lgg'],
];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RX = new RegExp(`(?<![\\w-])(${PAIRS.map((p) => esc(p[0])).sort((a, b) => b.length - a.length).join('|')})(?![\\w-])`, 'g'), MAP = new Map(PAIRS);
// the colours also appear without the dashes (the name of a swatch on the Colour page, `color-text-secondary` or `text-secondary`)
const BARE: readonly (readonly [string, string])[] = PAIRS.filter((p) => p[0].startsWith('--color-text-')).map((p) => [p[0].slice(8), p[1].slice(8)] as const);
const RXB = new RegExp(`(?<![\\w-])(${BARE.map((p) => esc(p[0])).join('|')})(?![\\w-])`, 'g'), MAPB = new Map(BARE);
/** The text with the new custom property names written as the old ones. */
export const legacyVars = (s: string): string => s.replace(RX, (m) => MAP.get(m)!).replace(RXB, (m) => MAPB.get(m)!);

/** A map keyed by the old names (the oracle's computed values) read with the new names, for the code that asks for a value by its name. */
export const modernVars = (rec: Record<string, string>): Record<string, string> => { const out: Record<string, string> = { ...rec }; for (const [n, o] of PAIRS) if (o in rec) out[n] = rec[o]!; return out; };
