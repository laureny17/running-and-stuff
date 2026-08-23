import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useCategory, useJoinCategory } from '../categories/queries.js';
import { useCreateGenericEntry } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { GenericSummary } from './GenericSummary.js';
import { GenericRankings } from './GenericRankings.js';
import { GenericGraph } from './GenericGraph.js';
import { GenericFeed } from './GenericFeed.js';
import { GenericEntryForm } from './GenericEntryForm.js';
import type { CategoryDetailDto } from '../../lib/api.js';
import styles from './CategoryPage.module.css';

export function CategoryPage() {
  const { id } = useParams<{ id: string }>();
  const { data: category, isPending, isError } = useCategory(id ?? '');

  if (isPending) return <LoadingState />;
  if (isError) return <EmptyState text="category not found." />;
  if (category.type !== 'generic' || !category.inputType) {
    return <EmptyState text="category not found." />;
  }

  return <CategoryPageContent category={category} />;
}

function CategoryPageContent({ category }: { category: CategoryDetailDto }) {
  const joinMutation = useJoinCategory();
  const inputType = category.inputType!;
  const showAggregates = inputType !== 'time';
  const canAdd = category.visibility === 'private' || category.joined;

  return (
    <div>
      <h1 className={styles.heading}>{category.name}</h1>

      {category.visibility === 'global' && !category.joined && (
        <div className={styles.joinBanner}>
          <span className={styles.joinText}>join to log your own entries.</span>
          <button
            type="button"
            className={styles.joinButton}
            disabled={joinMutation.isPending}
            onClick={() => joinMutation.mutate(category.id)}
          >
            join
          </button>
        </div>
      )}

      <div className={styles.section}>
        <GenericSummary categoryId={category.id} inputType={inputType} unit={category.unit} />
      </div>

      {category.visibility === 'global' && showAggregates && (
        <section className={styles.section}>
          <h2 className={styles.sectionHeading}>rankings</h2>
          <GenericRankings categoryId={category.id} inputType={inputType} unit={category.unit} />
        </section>
      )}

      {showAggregates && (
        <section className={styles.section}>
          <h2 className={styles.sectionHeading}>progress</h2>
          <GenericGraph categoryId={category.id} inputType={inputType} unit={category.unit} />
        </section>
      )}

      <section className={styles.section}>
        <h2 className={styles.sectionHeading}>recent activity</h2>
        <GenericFeed categoryId={category.id} inputType={inputType} unit={category.unit} />
      </section>

      {canAdd && (
        <AddEntrySection categoryId={category.id} inputType={inputType} unit={category.unit} />
      )}
    </div>
  );
}

function AddEntrySection({
  categoryId,
  inputType,
  unit,
}: {
  categoryId: string;
  inputType: NonNullable<CategoryDetailDto['inputType']>;
  unit: string | null;
}) {
  const createMutation = useCreateGenericEntry(categoryId);
  const [formKey, setFormKey] = useState(0);

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionHeading}>add activity</h2>
      <GenericEntryForm
        key={formKey}
        inputType={inputType}
        unit={unit}
        submitLabel="add"
        submitting={createMutation.isPending}
        error={createMutation.isError ? "couldn't save that entry. try again." : null}
        onSubmit={(values) =>
          createMutation.mutate(values, { onSuccess: () => setFormKey((k) => k + 1) })
        }
      />
    </section>
  );
}
