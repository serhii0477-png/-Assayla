import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { parseUserNumber, type Dec } from '../domain';
import { NumberField } from './NumberField';

/**
 * Fields that save on blur / Enter (TZ §6: autosave, no "Save" buttons while editing).
 * Render them with `key={stored value}` so an outside change resets the text.
 */

export interface AutosaveNumberProps {
  label: string;
  initial: string;
  onSave: (value: Dec | undefined) => void;
  hint?: string | undefined;
  suffix?: ReactNode;
  min?: number;
  max?: number;
  /** Empty text saves `undefined` (e.g. "use the default"). */
  allowEmpty?: boolean;
  placeholder?: string | undefined;
}

export function AutosaveNumber({
  label,
  initial,
  onSave,
  hint,
  suffix,
  min = 0,
  max,
  allowEmpty = false,
  placeholder,
}: AutosaveNumberProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string>();

  function commit() {
    if (text.trim() === '') {
      if (allowEmpty) {
        setError(undefined);
        if (initial !== '') onSave(undefined);
      } else setError(t('errors.number'));
      return;
    }
    const v = parseUserNumber(text);
    if (!v || v.lt(min) || (max !== undefined && v.gt(max))) {
      setError(max !== undefined ? t('errors.range', { min, max }) : t('errors.number'));
      return;
    }
    setError(undefined);
    if (v.toString() !== initial) onSave(v);
  }

  return (
    <NumberField
      label={label}
      hint={hint}
      value={text}
      onChange={setText}
      suffix={suffix}
      error={error}
      placeholder={placeholder}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

export function AutosaveText({
  label,
  initial,
  onSave,
  maxLength = 200,
  allowEmpty = false,
  hint,
  autoComplete,
}: {
  label: string;
  initial: string;
  onSave: (value: string) => void;
  maxLength?: number;
  /** Optional fields may be cleared; otherwise an empty value restores the saved one. */
  allowEmpty?: boolean;
  hint?: string | undefined;
  autoComplete?: string | undefined;
}) {
  const id = useId();
  const [text, setText] = useState(initial);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-muted">
        {label}
      </label>
      <input
        id={id}
        value={text}
        maxLength={maxLength}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const v = text.trim();
          if ((v || allowEmpty) && v !== initial) onSave(v);
          else if (!v && !allowEmpty) setText(initial);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
        autoComplete={autoComplete}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
