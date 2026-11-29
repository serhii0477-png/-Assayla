import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

export interface NumberFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type'
> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** One-sentence explanation of the term under the field (TZ principle 4). */
  hint?: string | undefined;
  /** Shown inside the field on the right: unit or currency. */
  suffix?: ReactNode;
  error?: string | undefined;
}

/**
 * Numeric input: `inputmode=decimal` (numeric keyboard), accepts comma or dot (TZ §6).
 * Keeps the raw text; parsing to Decimal happens in domain (`parseUserNumber`).
 */
export function NumberField({
  label,
  value,
  onChange,
  hint,
  suffix,
  error,
  className = '',
  ...rest
}: NumberFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ');
  return (
    <div className={['flex min-w-0 flex-col gap-1', className].join(' ')}>
      <label htmlFor={id} className="text-sm font-medium text-muted">
        {label}
      </label>
      <div
        className={[
          'flex min-h-12 items-center rounded-xl border bg-surface px-3',
          'focus-within:outline-3 focus-within:outline-accent',
          error ? 'border-danger' : 'border-border',
        ].join(' ')}
      >
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="next"
          className="min-h-12 min-w-0 flex-1 bg-transparent py-2 text-lg tabular-nums outline-none focus-visible:outline-none"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,\s-]/g, ''))}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          {...rest}
        />
        {suffix ? <span className="ml-2 shrink-0 text-muted">{suffix}</span> : null}
      </div>
      {error ? (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
