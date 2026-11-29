export interface BigNumberProps {
  label: string;
  /** Already formatted value — UI never calculates (TZ §3). */
  value: string;
  hint?: string;
}

/** Result number: ≥ 40 sp, tabular figures so digits do not jump while changing. */
export function BigNumber({ label, value, hint }: BigNumberProps) {
  return (
    <div className="min-w-0">
      <div className="text-sm font-medium text-muted">{label}</div>
      <div className="text-result font-bold tracking-tight break-words tabular-nums">{value}</div>
      {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
    </div>
  );
}
