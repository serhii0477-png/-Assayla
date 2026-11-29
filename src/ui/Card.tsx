import type { HTMLAttributes } from 'react';
import { TONE_BG, type Tone } from './look';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** Pastel background instead of the plain surface. */
  tone?: Tone | undefined;
}

export function Card({ className = '', tone, ...rest }: CardProps) {
  return (
    <section
      className={[
        'rounded-card p-4 shadow-card',
        tone ? TONE_BG[tone] : 'bg-surface',
        className,
      ].join(' ')}
      {...rest}
    />
  );
}
