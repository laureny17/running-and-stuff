import { useState, type FormEvent } from 'react';
import { todayLocalDate } from '../../lib/date.js';
import type { CategoryInputType } from '../../lib/api.js';
import styles from './GenericEntryForm.module.css';

export interface GenericEntryFormValues {
  activityDate: string;
  value: number | string | boolean;
}

export function GenericEntryForm({
  inputType,
  unit,
  initialValues,
  submitLabel,
  submitting,
  error,
  onSubmit,
}: {
  inputType: CategoryInputType;
  unit: string | null;
  initialValues?: Partial<GenericEntryFormValues>;
  submitLabel: string;
  submitting: boolean;
  error?: string | null;
  onSubmit: (values: GenericEntryFormValues) => void;
}) {
  const [activityDate, setActivityDate] = useState(initialValues?.activityDate ?? todayLocalDate());

  const initialNumber = typeof initialValues?.value === 'number' ? initialValues.value : undefined;
  const [numberText, setNumberText] = useState(
    inputType === 'number' && initialNumber !== undefined ? String(initialNumber) : '',
  );
  const [minutesText, setMinutesText] = useState(
    inputType === 'duration' && initialNumber !== undefined ? String(initialNumber / 60) : '',
  );
  const [timeText, setTimeText] = useState(
    inputType === 'time' && typeof initialValues?.value === 'string' ? initialValues.value : '',
  );
  const [boolValue, setBoolValue] = useState(
    inputType === 'boolean' && typeof initialValues?.value === 'boolean'
      ? initialValues.value
      : false,
  );

  function computeValue(): number | string | boolean | null {
    if (inputType === 'number') {
      const n = Number(numberText);
      return numberText.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
    }
    if (inputType === 'duration') {
      const minutes = Number(minutesText);
      return minutesText.trim() !== '' && Number.isFinite(minutes) && minutes >= 0
        ? Math.round(minutes * 60)
        : null;
    }
    if (inputType === 'time') {
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(timeText) ? timeText : null;
    }
    return boolValue;
  }

  const value = computeValue();
  const isValid = activityDate.length > 0 && value !== null;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isValid) return;
    onSubmit({ activityDate, value: value! });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="entry-date">
            date
          </label>
          <input
            id="entry-date"
            className={styles.input}
            type="date"
            value={activityDate}
            max={todayLocalDate()}
            required
            onChange={(event) => setActivityDate(event.target.value)}
          />
        </div>

        {inputType === 'number' && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="entry-value">
              {unit ?? 'value'}
            </label>
            <input
              id="entry-value"
              className={styles.input}
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={numberText}
              onChange={(event) => setNumberText(event.target.value)}
            />
          </div>
        )}

        {inputType === 'duration' && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="entry-value">
              minutes
            </label>
            <input
              id="entry-value"
              className={styles.input}
              type="number"
              inputMode="numeric"
              step="1"
              min="0"
              value={minutesText}
              onChange={(event) => setMinutesText(event.target.value)}
            />
          </div>
        )}

        {inputType === 'time' && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="entry-value">
              time
            </label>
            <input
              id="entry-value"
              className={styles.input}
              type="time"
              value={timeText}
              onChange={(event) => setTimeText(event.target.value)}
            />
          </div>
        )}
      </div>

      {inputType === 'boolean' && (
        <label className={styles.checkboxRow} htmlFor="entry-value">
          <input
            id="entry-value"
            className={styles.checkbox}
            type="checkbox"
            checked={boolValue}
            onChange={(event) => setBoolValue(event.target.checked)}
          />
          done
        </label>
      )}

      <button type="submit" className={styles.submit} disabled={!isValid || submitting}>
        {submitting ? 'saving...' : submitLabel}
      </button>
    </form>
  );
}
