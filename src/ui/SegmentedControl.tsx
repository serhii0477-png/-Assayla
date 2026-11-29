import { useId, type ReactNode } from 'react';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
}

/** Radio group styled as segments; keyboard and screen-reader friendly via native radios. */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedControlProps<T>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-muted">{label}</legend>
      <div className="flex flex-wrap gap-1 rounded-[1.75rem] bg-surface-2 p-1">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={[
                'flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-full text-center',
                option.icon
                  ? 'flex-col gap-0.5 rounded-[1.25rem] px-2 py-1.5 text-sm leading-tight'
                  : 'gap-2 px-3 text-base',
                'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent',
                checked ? 'bg-surface font-bold text-text shadow-card' : 'text-muted',
              ].join(' ')}
            >
              <input
                type="radio"
                className="sr-only"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
              />
              {option.icon}
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
