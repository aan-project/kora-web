// Avatar (rule PIC-01, owner decision 2026-12-14): a person of the bank shows a picture (Toon Head by Johan Melin, DiceBear, CC BY 4.0) on a soft tint, a customer shows initials.
import type { ReactNode } from 'react';
import { initials } from '../../lib/text';
import { avatarOf, avatarSrc } from './avatarOf';

export interface AvatarProps {
  name: string | null | undefined;
  variant?: 'picture' | 'initials';
  /** the class of the place, which gives the size: `hav` 36px, `av` 32px, `c3av` 80px, `hav pcx-f pcx-sm` 24px, `hav pcx-f pcx-xl` 64px */
  cls?: string;
  /** drawn over the avatar (the status dot of a customer); with it the avatar is not hidden from a screen reader */
  children?: ReactNode;
}
export function Avatar({ name, variant = 'initials', cls = 'hav', children }: AvatarProps) {
  const hidden = children ? {} : { 'aria-hidden': true as const };
  if (variant === 'initials') return <span className={cls} {...hidden}>{initials(name)}{children}</span>;
  const a = avatarOf(name ?? '');
  return <span className={`${cls} avp avp-${a.tint}`} {...hidden}><img src={avatarSrc(a.set, a.n)} alt="" />{children}</span>;
}
