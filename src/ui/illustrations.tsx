import type { ReactNode, SVGProps } from 'react';
import { APP_NAME } from '../app-id';
import type { IllustrationName } from './look';

/**
 * Line illustrations in the "Pastel" style (variant 3): one stroke weight, round caps,
 * drawn in `currentColor` so they follow the theme. Decorative only (aria-hidden).
 */
const PATHS: Record<IllustrationName, ReactNode> = {
  macaron: (
    <>
      <path d="M11 27c0-8 9.5-13 21-13s21 5 21 13z" />
      <path d="M14 27h36c2 0 3 2 3 4.5S52 36 50 36H14c-2 0-3-2-3-4.5S12 27 14 27Z" />
      <path d="M11 36h42c0 8-9.5 13-21 13s-21-5-21-13Z" />
      <path d="M20 20c2-1.5 4.5-2.3 7-2.6" />
    </>
  ),
  bread: (
    <>
      <path d="M10 33c0-9 9.5-15 22-15s22 6 22 15c0 3-2 5-5 5v14H15V38c-3 0-5-2-5-5Z" />
      <path d="M22 26l4 6M30 24l4 6M38 26l4 6" />
    </>
  ),
  pizza: (
    <>
      <path d="M11 17c13.5-6.5 28.5-6.5 42 0L32 57Z" />
      <path d="M14 23c11.5-5 24.5-5 36 0" />
      <circle cx="27" cy="29" r="3" />
      <circle cx="37" cy="31" r="3" />
      <circle cx="31" cy="41" r="2.5" />
    </>
  ),
  dumpling: (
    <>
      <path d="M6 50h52" />
      <path d="M8 46a24 24 0 0 1 48 0Z" />
      <path d="M14.1 39.5A19 19 0 0 1 49.9 39.5" />
      <path d="M9.4 37.8l4.7 1.7M15 29l3.6 3.6M23.8 23.4l1.7 4.7M32 22v5M40.2 23.4l-1.7 4.7M49 29l-3.6 3.6M54.6 37.8l-4.7 1.7" />
      <path d="M26 15c-2-2 2-4 0-6M38 15c-2-2 2-4 0-6" />
    </>
  ),
  roll: (
    <>
      <circle cx="32" cy="33" r="21" />
      <path d="M32 33c0-2.5 3.5-2.5 3.5 0 0 4.5-7 4.5-7 0 0-7 10.5-7 10.5 0 0 9.5-14 9.5-14 0 0-12 17.5-12 17.5 0 0 14-21 15-21 2" />
    </>
  ),
  eclair: (
    <>
      <path d="M6 50h52" />
      <path d="M8 37c0-5 4-8 9-8h30c5 0 9 3 9 8s-4 8-9 8H17c-5 0-9-3-9-8Z" />
      <path d="M11 33c4-2 8 2 12 0s8 2 12 0 8 2 12 0 5 1 7 .5" />
    </>
  ),
  brownie: (
    <>
      <path d="M13 28l10-9h28l-10 9z" />
      <path d="M13 28h28v22H13z" />
      <path d="M41 28l10-9v22l-10 9" />
      <path d="M13 38h28" />
      <path d="M22 23.5h.01M33 22h.01M44 23h.01" strokeWidth="3.5" />
    </>
  ),
  pancakes: (
    <>
      <path d="M6 56h52" />
      <ellipse cx="32" cy="24" rx="18" ry="5" />
      <path d="M14 24v6c0 3 8 5 18 5s18-2 18-5v-6" />
      <path d="M13 33.5v6c0 3 8.5 5 19 5s19-2 19-5v-6" />
      <path d="M11 43v5c0 3 9.5 5.5 21 5.5s21-2.5 21-5.5v-5" />
      <path d="M27 20c0-3 2.5-5 5-5s5 2 5 5" />
    </>
  ),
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
  paska: (
    <>
      <path d="M8 56h48" />
      <path d="M18 33h28v19c0 1.7-1.3 3-3 3H21c-1.7 0-3-1.3-3-3z" />
      <path d="M16 31c0-9 7-15 16-15s16 6 16 15c-2.5 0-2.5 4-5 4s-2.5-4-5.5-4-2.5 5-5.5 5-2.5-5-5.5-5-2.5 4-5 4-2.5-4-5.5-4Z" />
      <path d="M25 23h.01M32 21h.01M39 24h.01" strokeWidth="3" />
      <path d="M32 8v6M29 11h6" />
    </>
  ),
  pot: (
    <>
      <path d="M12 29h40v17c0 5-4 9-9 9H21c-5 0-9-4-9-9z" />
      <path d="M9 29h46" />
      <path d="M12 34H6M52 34h6" />
      <path d="M24 21c-2-2 2-4 0-7M32 21c-2-2 2-4 0-7M40 21c-2-2 2-4 0-7" />
    </>
  ),
  bowl: (
    <>
      <path d="M8 33h48c0 11-10.7 20-24 20S8 44 8 33Z" />
      <path d="M23 53l-2 4h22l-2-4" />
      <path d="M17 33c-1-6 4-11 10-9 2-4 8-5 11-2 4-2 9 1 9 6" />
      <path d="M30 24c2-5 6-7 10-7-1 4-4 7-10 7Z" />
    </>
  ),
  gift: (
    <>
      <rect x="12" y="26" width="40" height="10" rx="2" />
      <path d="M15 36v17c0 1.1.9 2 2 2h30c1.1 0 2-.9 2-2V36" />
      <path d="M32 26v29" />
      <path d="M32 26c-3-7-13-10-14-4-1 4 7 4 14 4Zm0 0c3-7 13-10 14-4 1 4-7 4-14 4Z" />
    </>
  ),
  skewer: (
    <>
      <path d="M32 6v48" />
      <path d="M32 6l8 3-8 3" />
      <circle cx="32" cy="22" r="5" />
      <path d="M20 37c0-5 5-8 12-8s12 3 12 8z" />
      <rect x="18" y="37" width="28" height="8" rx="2" />
      <path d="M12 54h40" />
    </>
  ),
  glass: (
    <>
      <path d="M16 15h32l-4 39c-.2 1.7-1.6 3-3.3 3H23.3c-1.7 0-3.1-1.3-3.3-3z" />
      <path d="M17.5 27h29M18.8 39h26.4M20 48h24" />
      <circle cx="32" cy="9" r="3.5" />
    </>
  ),
  house: (
    <>
      <path d="M8 30 32 10l24 20" />
      <path d="M14 27v27h36V27" />
      <path d="M27 54V43c0-2.8 2.2-5 5-5s5 2.2 5 5v11" />
      <path d="M18 35h6v6h-6zM40 35h6v6h-6z" />
      <path d="M12 31c2 2 4 2 6 0s4-2 6 0 4 2 6 0 4-2 6 0 4 2 6 0 4-2 6 0" />
    </>
  ),
  leaf: (
    <>
      <path d="M14 50C10 30 22 12 52 12c0 30-18 42-38 38Z" />
      <path d="M14 50 40 24" />
      <path d="M22 42h11M29 35v-9M35 29h9" />
    </>
  ),
  burger: (
    <>
      <path d="M12 30c0-9 9-15 20-15s20 6 20 15z" />
      <path d="M10 34c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2 2.5 2 5 2 2.5-2 5-2 2.5 2 5 2 2.5-2 5-2" />
      <rect x="11" y="39" width="42" height="6" rx="3" />
      <path d="M12 49h40c0 4-3 7-7 7H19c-4 0-7-3-7-7Z" />
      <path d="M24 22h.01M32 20h.01M40 22h.01" strokeWidth="3" />
    </>
  ),
  drumstick: (
    <>
      <path d="M36 29c6-6 4-17-5-19S14 14 14 24c0 7 4 12 10 13 4 .7 9-5 12-8Z" />
      <path d="M34 32l11 11" />
      <path d="M45 43c-1-3 2-6 5-5 1-3 5-3 6 0s-1 6-4 5c1 3-2 6-5 5s-3-3-2-5Z" />
      <path d="M21 21c1-3 4-5 7-5" />
    </>
  ),
  croissant: (
    <>
      <path d="M6 44c4-14 15-23 26-23s22 9 26 23c-6-3-11-3-14-1-3-5-7-7-12-7s-9 2-12 7c-3-2-8-2-14 1Z" />
      <path d="M21 26l4 10M32 21v14M43 26l-4 10" />
    </>
  ),
  tart: (
    <>
      <path d="M8 37h48l-4 13c-.6 2-2.4 3-4.4 3H16.4c-2 0-3.8-1-4.4-3z" />
      <path d="M17 42l2 10M27 42l1 11M37 42l-1 11M47 42l-2 10" />
      <circle cx="21" cy="31" r="5" />
      <circle cx="33" cy="29" r="5" />
      <circle cx="44" cy="32" r="4" />
    </>
  ),
  strawberry: (
    <>
      <path d="M32 56c-10-4-19-15-19-25 0-6 4-9 9-9 4 0 7 2 10 2s6-2 10-2c5 0 9 3 9 9 0 10-9 21-19 25Z" />
      <path d="M22 22c2-5 6-7 10-7s8 2 10 7M32 15V8" />
      <path d="M24 32h.01M32 30h.01M40 32h.01M28 40h.01M36 40h.01M32 48h.01" strokeWidth="3" />
    </>
  ),
  platter: (
    <>
      <ellipse cx="32" cy="40" rx="26" ry="13" />
      <path d="M13 40l10-13 10 13z" />
      <circle cx="43" cy="35" r="6" />
      <path d="M41 33h.01M45 36h.01" strokeWidth="3" />
      <circle cx="49" cy="45" r="2.5" />
      <circle cx="44" cy="47" r="2.5" />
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
