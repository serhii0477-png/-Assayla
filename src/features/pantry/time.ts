/** Prices older than this are marked "not updated for a while". */
export const STALE_DAYS = 30;

/** Whole days between an ISO date and now (0 = today). */
export function relativeDays(iso: string, now: number = Date.now()): number {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return 0;
  return Math.max(0, Math.floor((now - then) / 86_400_000));
}
