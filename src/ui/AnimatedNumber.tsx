import { useEffect, useRef, useState } from 'react';

export interface AnimatedNumberProps {
  /** Final, exact text (formatted from a Decimal). Always what is shown when the animation ends. */
  text: string;
  /** Approximate numeric value used only to draw intermediate frames. */
  approx: number;
  /** Formats intermediate frames. */
  format: (n: number) => string;
  durationMs?: number;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window === 'undefined' ||
    typeof requestAnimationFrame !== 'function' ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

/** Count-up of the result numbers: ≤ 600 ms, disabled with prefers-reduced-motion (TZ §6). */
export function AnimatedNumber({ text, approx, format, durationMs = 500 }: AnimatedNumberProps) {
  const reduced = prefersReducedMotion();
  const [frame, setFrame] = useState<{ for: string; value: string } | undefined>();
  const from = useRef(0);

  useEffect(() => {
    if (reduced) {
      from.current = approx;
      return;
    }
    const start = performance.now();
    const startValue = from.current;
    const duration = Math.min(durationMs, 600);
    let id = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      if (t >= 1) {
        from.current = approx;
        setFrame(undefined);
        return;
      }
      const eased = 1 - (1 - t) ** 3;
      setFrame({ for: text, value: format(startValue + (approx - startValue) * eased) });
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [text, approx, format, durationMs, reduced]);

  const display = !reduced && frame?.for === text ? frame.value : text;
  // Screen readers get the final value only.
  return (
    <>
      <span aria-hidden="true">{display}</span>
      <span className="sr-only">{text}</span>
    </>
  );
}
