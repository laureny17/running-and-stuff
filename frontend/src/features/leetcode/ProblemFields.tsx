import { CloseIcon } from '../../app-shell/icons.js';
import type { LeetcodeDifficulty } from '../../lib/api.js';
import styles from './ProblemFields.module.css';

export interface ProblemFieldsValue {
  difficulty: LeetcodeDifficulty;
  problemNumber: string;
  problemName: string;
}

export function ProblemFields({
  idPrefix,
  value,
  onChange,
  onRemove,
}: {
  idPrefix: string;
  value: ProblemFieldsValue;
  onChange: (value: ProblemFieldsValue) => void;
  onRemove?: () => void;
}) {
  return (
    <div className={styles.row}>
      <div className={styles.fields}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${idPrefix}-difficulty`}>
            difficulty
          </label>
          <select
            id={`${idPrefix}-difficulty`}
            className={styles.select}
            value={value.difficulty}
            onChange={(event) =>
              onChange({ ...value, difficulty: event.target.value as LeetcodeDifficulty })
            }
          >
            <option value="easy">easy</option>
            <option value="medium">medium</option>
            <option value="hard">hard</option>
          </select>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${idPrefix}-number`}>
            #
          </label>
          <input
            id={`${idPrefix}-number`}
            className={styles.input}
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            value={value.problemNumber}
            onChange={(event) => onChange({ ...value, problemNumber: event.target.value })}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${idPrefix}-name`}>
            name
          </label>
          <input
            id={`${idPrefix}-name`}
            className={styles.input}
            type="text"
            value={value.problemName}
            onChange={(event) => onChange({ ...value, problemName: event.target.value })}
          />
        </div>
      </div>
      {onRemove && (
        <button
          type="button"
          className={styles.removeButton}
          aria-label="remove problem"
          onClick={onRemove}
        >
          <CloseIcon />
        </button>
      )}
    </div>
  );
}
