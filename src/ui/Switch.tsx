import { useId, type ReactNode } from 'react';

export interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: ReactNode;
}

/** On/off switch (role="switch"), whole row is the touch target. */
export function Switch({ label, checked, onChange, description }: SwitchProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="flex min-h-12 w-full items-center justify-between gap-3 text-left"
      >
        <span className="font-medium">{label}</span>
        <span
          aria-hidden="true"
          className={[
            'relative h-7 w-12 shrink-0 rounded-full transition-colors',
            checked ? 'bg-accent' : 'bg-border',
          ].join(' ')}
        >
          <span
            className={[
              'absolute top-1 h-5 w-5 rounded-full bg-surface shadow transition-transform',
              checked ? 'translate-x-6' : 'translate-x-1',
            ].join(' ')}
          />
        </span>
      </button>
      {description ? <div className="text-sm text-muted">{description}</div> : null}
    </div>
  );
}
