import { useState, type FormEvent } from 'react';
import { todayLocalDate } from '../../lib/date.js';
import { ProblemFields, type ProblemFieldsValue } from './ProblemFields.js';
import type { ProblemInput } from '../../lib/api.js';
import styles from './AddProblemsForm.module.css';

function emptyProblem(): ProblemFieldsValue {
  return { difficulty: 'easy', problemNumber: '', problemName: '' };
}

export function AddProblemsForm({
  submitting,
  error,
  onSubmit,
}: {
  submitting: boolean;
  error?: string | null;
  onSubmit: (values: { activityDate: string; problems: ProblemInput[] }) => void;
}) {
  const [activityDate, setActivityDate] = useState(todayLocalDate());
  const [problems, setProblems] = useState<ProblemFieldsValue[]>([emptyProblem()]);

  const parsed = problems.map((p) => ({
    difficulty: p.difficulty,
    problemNumber: Number(p.problemNumber),
    problemName: p.problemName.trim(),
  }));
  const isValid =
    activityDate.length > 0 &&
    parsed.every(
      (p) => Number.isInteger(p.problemNumber) && p.problemNumber > 0 && p.problemName.length > 0,
    );

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isValid) return;
    onSubmit({ activityDate, problems: parsed });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      <div className={styles.dateField}>
        <label className={styles.label} htmlFor="problems-date">
          date
        </label>
        <input
          id="problems-date"
          className={styles.input}
          type="date"
          value={activityDate}
          max={todayLocalDate()}
          required
          onChange={(event) => setActivityDate(event.target.value)}
        />
      </div>

      <div className={styles.problems}>
        {problems.map((problem, index) => (
          <ProblemFields
            key={index}
            idPrefix={`problem-${index}`}
            value={problem}
            onChange={(next) =>
              setProblems((current) => current.map((p, i) => (i === index ? next : p)))
            }
            onRemove={
              problems.length > 1
                ? () => setProblems((current) => current.filter((_, i) => i !== index))
                : undefined
            }
          />
        ))}
      </div>

      <button
        type="button"
        className={styles.addAnother}
        onClick={() => setProblems((current) => [...current, emptyProblem()])}
      >
        + add another problem
      </button>

      <button type="submit" className={styles.submit} disabled={!isValid || submitting}>
        {submitting ? 'saving...' : 'save'}
      </button>
    </form>
  );
}
