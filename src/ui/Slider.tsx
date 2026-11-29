import { useId } from 'react';

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Text of the current value, e.g. "−10 %" or "× 2". */
  valueText: string;
  hint?: string | undefined;
}

/** Range input with a visible, announced value. Touch target ≥ 48 dp. */
export function Slider({ label, value, min, max, step, onChange, valueText, hint }: SliderProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-muted">
          {label}
        </label>
        <output htmlFor={id} className="font-semibold tabular-nums">
          {valueText}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={valueText}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-12 w-full cursor-pointer accent-[var(--accent)]"
      />
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </div>
  );
}
