import { useState, type FormEvent } from 'react';
import { SegmentedControl } from '../../components/SegmentedControl.js';
import type { CategoryInputType, CategoryVisibility, CreateCategoryInput } from '../../lib/api.js';
import styles from './CreateCategoryForm.module.css';

const unitInputTypes: CategoryInputType[] = ['number', 'duration'];

export function CreateCategoryForm({
  submitting,
  error,
  onSubmit,
}: {
  submitting: boolean;
  error?: string | null;
  onSubmit: (input: CreateCategoryInput) => void;
}) {
  const [name, setName] = useState('');
  const [visibility, setVisibility] = useState<CategoryVisibility>('global');
  const [inputType, setInputType] = useState<CategoryInputType>('number');
  const [unit, setUnit] = useState('');

  const needsUnit = unitInputTypes.includes(inputType);
  const isValid = name.trim().length > 0 && (!needsUnit || unit.trim().length > 0);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isValid) return;

    const trimmedName = name.trim();
    if (inputType === 'number' || inputType === 'duration') {
      onSubmit({ name: trimmedName, visibility, inputType, unit: unit.trim() });
    } else {
      onSubmit({ name: trimmedName, visibility, inputType });
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      <div className={styles.field}>
        <label className={styles.label} htmlFor="category-name">
          name
        </label>
        <input
          id="category-name"
          className={styles.input}
          type="text"
          maxLength={50}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </div>

      <div className={styles.field}>
        <span className={styles.label}>visibility</span>
        <SegmentedControl
          label="visibility"
          value={visibility}
          onChange={setVisibility}
          options={[
            { value: 'global', label: 'global' },
            { value: 'private', label: 'private' },
          ]}
        />
      </div>

      <div className={styles.field}>
        <span className={styles.label}>input</span>
        <SegmentedControl
          label="input type"
          value={inputType}
          onChange={setInputType}
          options={[
            { value: 'number', label: 'number' },
            { value: 'duration', label: 'duration' },
            { value: 'time', label: 'time' },
            { value: 'boolean', label: 'yes/no' },
          ]}
        />
      </div>

      {needsUnit && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="category-unit">
            unit
          </label>
          <input
            id="category-unit"
            className={styles.input}
            type="text"
            maxLength={20}
            placeholder={inputType === 'number' ? 'e.g. bottles, pages' : undefined}
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            required
          />
        </div>
      )}

      <button type="submit" className={styles.submit} disabled={!isValid || submitting}>
        {submitting ? 'creating...' : 'create'}
      </button>
    </form>
  );
}
