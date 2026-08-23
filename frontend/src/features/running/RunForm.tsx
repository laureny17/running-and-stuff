import { useState, type FormEvent } from 'react';
import { todayLocalDate } from '../../lib/date.js';
import styles from './RunForm.module.css';

export interface RunFormValues {
  activityDate: string;
  distanceMiles: number;
}

export function RunForm({
  initialValues,
  submitLabel,
  submitting,
  error,
  onSubmit,
}: {
  initialValues?: Partial<RunFormValues>;
  submitLabel: string;
  submitting: boolean;
  error?: string | null;
  onSubmit: (values: RunFormValues) => void;
}) {
  const [activityDate, setActivityDate] = useState(initialValues?.activityDate ?? todayLocalDate());
  const [distanceMiles, setDistanceMiles] = useState(
    initialValues?.distanceMiles !== undefined ? String(initialValues.distanceMiles) : '',
  );

  const parsedDistance = Number(distanceMiles);
  const isValid = activityDate.length > 0 && distanceMiles.trim() !== '' && parsedDistance > 0;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isValid) return;
    onSubmit({ activityDate, distanceMiles: parsedDistance });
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
          <label className={styles.label} htmlFor="run-date">
            date
          </label>
          <input
            id="run-date"
            className={styles.input}
            type="date"
            value={activityDate}
            max={todayLocalDate()}
            required
            onChange={(event) => setActivityDate(event.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="run-miles">
            miles
          </label>
          <input
            id="run-miles"
            className={styles.input}
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            placeholder="0.0"
            value={distanceMiles}
            required
            onChange={(event) => setDistanceMiles(event.target.value)}
          />
        </div>
      </div>
      <button type="submit" className={styles.submit} disabled={!isValid || submitting}>
        {submitting ? 'saving...' : submitLabel}
      </button>
    </form>
  );
}
