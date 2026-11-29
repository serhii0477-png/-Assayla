import type { ReactNode, SVGProps } from 'react';
import { APP_NAME } from '../app-id';
import type { IllustrationName } from './look';

/**
 * Line illustrations in the "Pastel" style (variant 3): one stroke weight, round caps,
 * drawn in `currentColor` so they follow the theme. Decorative only (aria-hidden).
 */
const PATHS: Record<IllustrationName, ReactNode> = {
  cake: (
    <>
      <path d="M8 55h48" />
      <rect x="13" y="31" width="38" height="21" rx="4" />
      <path d="M13 42h38" />
      <path d="M13 36c3 0 3 5 6.5 5s3-5 6-5 3 7 6.5 7 3-7 6-7 3 4 6.5 4 3-4 6-4" />
      <circle cx="25" cy="25" r="3.5" />
      <circle cx="32" cy="22" r="3.5" />
      <circle cx="39" cy="25" r="3.5" />
      <path d="M32 18.5c1-3 3.5-4.5 6-4.5" />
    </>
  ),
  slice: (
    <>
      <path d="M9 41 44 22l11 19" />
      <path d="M9 41h46v12H9z" />
      <path d="M9 47h46" />
      <path d="M40 21c-1-4 1-7 4.5-7s5.5 3.5 4.5 7c-1 2.5-3 3.5-4.5 3.5S41 23.5 40 21Z" />
    </>
  ),
  cupcake: (
    <>
      <path d="M18 37h28l-4 18H22z" />
      <path d="M26 37l1 18M32 37v18M38 37l-1 18" />
      <path d="M16 37c-3-7 4-11 9-9 0-6 14-7 14 0 5-2 12 2 9 9z" />
      <circle cx="32" cy="17" r="3.5" />
      <path d="M32 13.5c0-3 2-5 4-6" />
    </>
  ),
  cookie: (
    <>
      <circle cx="32" cy="33" r="21" />
      <path
        d="M23 25h.01M38 23h.01M42 36h.01M28 40h.01M33 31h.01M24 34h.01M36 45h.01"
        strokeWidth="5"
      />
    </>
  ),
  gingerbread: (
    <>
      <circle cx="32" cy="15" r="7.5" />
      <path d="M26.5 22.5H23c-6 0-9 3-8 6.5 1 3 4 3 7.5 3h2L21 50c-1 4 3 6 5 3.5l6-8.5 6 8.5c2 2.5 6 .5 5-3.5l-3.5-18h2c3.5 0 6.5 0 7.5-3 1-3.5-2-6.5-8-6.5h-3.5" />
      <path d="M32 28h.01M32 35h.01" strokeWidth="4" />
      <path d="M29 14h.01M35 14h.01" strokeWidth="3" />
      <path d="M29.5 18c1.5 1 3.5 1 5 0" />
    </>
  ),
  bonbon: (
    <>
      <ellipse cx="32" cy="33" rx="13" ry="10" />
      <path d="M19 33 8 24l2.5 9L8 42zM45 33l11-9-2.5 9 2.5 9z" />
      <path d="M27 24.5c-2 5-2 12 0 17M37 24.5c2 5 2 12 0 17" />
    </>
  ),
  candle: (
    <>
      <rect x="17" y="26" width="30" height="29" rx="6" />
      <path d="M17 34h30" />
      <path d="M32 26v-5" />
      <path d="M32 7c4 5 4.5 9.5 0 13-4.5-3.5-4-8 0-13Z" />
      <path d="M24 44h.01" strokeWidth="3" />
    </>
  ),
  soap: (
    <>
      <path d="M10 39c0-4 3-7 7-7h29c4 0 7 3 7 7v6c0 4-3 7-7 7H17c-4 0-7-3-7-7z" />
      <path d="M14 33l7-7h26c4 0 7 3 6 7" />
      <circle cx="44" cy="15" r="4.5" />
      <circle cx="53" cy="9" r="2.5" />
      <circle cx="36" cy="9" r="2" />
      <path d="M19 42h14" />
    </>
  ),
  diffuser: (
    <>
      <path d="M22 37c0-4 3-6 6-6h8c3 0 6 2 6 6v14c0 3-2 5-5 5H27c-3 0-5-2-5-5z" />
      <path d="M27 31v-5h10v5" />
      <path d="M30 26 19 6M32 26V4M34 26 46 8" />
      <path d="M22 43h20" />
    </>
  ),
  jar: (
    <>
      <rect x="17" y="13" width="30" height="8" rx="3" />
      <path d="M19 21h26c2 0 3 1.5 3 3.5V51c0 2.5-2 4.5-4.5 4.5h-23C18 55.5 16 53.5 16 51V24.5c0-2 1-3.5 3-3.5Z" />
      <path d="M32 45.5s-8-4.5-8-9.5c0-2.5 2-4.5 4.3-4.5 1.6 0 3 .9 3.7 2.2.7-1.3 2.1-2.2 3.7-2.2 2.3 0 4.3 2 4.3 4.5 0 5-8 9.5-8 9.5Z" />
    </>
  ),
};

export interface IllustrationProps extends SVGProps<SVGSVGElement> {
  name: IllustrationName;
  size?: number;
}

export function Illustration({ name, size = 64, ...rest }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}

/** Little four-point sparkles around the wordmark and the icon. */
export function Sparkle({ size = 12, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="currentColor"
    >
      <path d="M12 1c.8 5.6 3.3 8.6 11 11-7.7 2.4-10.2 5.4-11 11-.8-5.6-3.3-8.6-11-11 7.7-2.4 10.2-5.4 11-11Z" />
    </svg>
  );
}

/** "Assayla" wordmark with sparkles and a little swash (decorative; the app name is in <title>). */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <div className={['relative mx-auto w-fit px-5 text-center', className].join(' ')}>
      <Sparkle size={10} className="absolute top-1 left-0 text-accent opacity-70" />
      <Sparkle size={14} className="absolute top-0 right-0 text-sparkle" />
      <span className="block text-3xl leading-none font-black tracking-tight text-text">
        {APP_NAME}
      </span>
      <svg
        viewBox="0 0 60 10"
        width={60}
        height={10}
        aria-hidden="true"
        className="mx-auto mt-0.5 text-text"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
      >
        <path d="M3 3c8 6 20 6 27 2 4-2 6 1 4 3-2 1.5-4-1-2-3 5-4 15-4 25-2" />
      </svg>
    </div>
  );
}
