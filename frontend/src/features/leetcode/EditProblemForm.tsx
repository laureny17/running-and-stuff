import { useState, type FormEvent } from 'react';
import { todayLocalDate } from '../../lib/date.js';
import { ProblemFields, type ProblemFieldsValue } from './ProblemFields.js';
import type { LeetcodeEntryDto } from '../../lib/api.js';
import styles from './AddProblemsForm.module.css';

export function EditProblemForm({
  entry,
  submitting,
  error,
  onSubmit,
}: {
  entry: LeetcodeEntryDto;
  submitting: boolean;
  error?: string | null;
  onSubmit: (values: {
    activityDate: string;
    difficulty: LeetcodeEntryDto['difficulty'];
    problemNumber: number;
    problemName: string;
  }) => void;
}) {
  const [activityDate, setActivityDate] = useState(entry.activityDate);
  const [problem, setProblem] = useState<ProblemFieldsValue>({
    difficulty: entry.difficulty,
    problemNumber: String(entry.problemNumber),
    problemName: entry.problemName,
  });

  const parsedNumber = Number(problem.problemNumber);
  const isValid =
    activityDate.length > 0 &&
    Number.isInteger(parsedNumber) &&
    parsedNumber > 0 &&
    problem.problemName.trim().length > 0;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isValid) return;
    onSubmit({
      activityDate,
      difficulty: problem.difficulty,
      problemNumber: parsedNumber,
      problemName: problem.problemName.trim(),
    });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      <div className={styles.dateField}>
        <label className={styles.label} htmlFor="edit-problem-date">
          date
        </label>
        <input
          id="edit-problem-date"
          className={styles.input}
          type="date"
          value={activityDate}
          max={todayLocalDate()}
          required
          onChange={(event) => setActivityDate(event.target.value)}
        />
      </div>

      <ProblemFields idPrefix="edit-problem" value={problem} onChange={setProblem} />

      <button type="submit" className={styles.submit} disabled={!isValid || submitting}>
        {submitting ? 'saving...' : 'save'}
      </button>
    </form>
  );
}
