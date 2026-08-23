import { useState } from 'react';
import { useCategory, useJoinCategory } from '../categories/queries.js';
import { useRunningCategory } from './useRunningCategory.js';
import { useCreateRunningEntry } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { RunningSummary } from './RunningSummary.js';
import { RunningRankings } from './RunningRankings.js';
import { RunningGraph } from './RunningGraph.js';
import { RunningFeed } from './RunningFeed.js';
import { RunForm } from './RunForm.js';
import styles from './RunningPage.module.css';

export function RunningPage() {
  const { category, isPending, isError } = useRunningCategory();

  if (isPending) return <LoadingState />;
  if (isError || !category) return <EmptyState text="couldn't load running." />;

  return <RunningPageContent categoryId={category.id} />;
}

function RunningPageContent({ categoryId }: { categoryId: string }) {
  const { data: detail } = useCategory(categoryId);
  const joinMutation = useJoinCategory();

  return (
    <div>
      <h1 className={styles.heading}>running</h1>

      {detail && !detail.joined && (
        <div className={styles.joinBanner}>
          <span className={styles.joinText}>join to log your own runs.</span>
          <button
            type="button"
            className={styles.joinButton}
            disabled={joinMutation.isPending}
            onClick={() => joinMutation.mutate(categoryId)}
          >
            join
          </button>
        </div>
      )}

      <RunningSummary categoryId={categoryId} />
      <RunningRankings categoryId={categoryId} />
      <RunningGraph categoryId={categoryId} />
      <RunningFeed categoryId={categoryId} />

      {detail?.joined && <AddRunSection categoryId={categoryId} />}
    </div>
  );
}

function AddRunSection({ categoryId }: { categoryId: string }) {
  const createMutation = useCreateRunningEntry(categoryId);
  // bumping this remounts RunForm with fresh initial state after a successful add, instead of
  // leaving the just-submitted values sitting in the fields.
  const [formKey, setFormKey] = useState(0);

  return (
    <section className={styles.addSection}>
      <h2 className={styles.addHeading}>add run</h2>
      <RunForm
        key={formKey}
        submitLabel="add run"
        submitting={createMutation.isPending}
        error={createMutation.isError ? "couldn't add that run. try again." : null}
        onSubmit={(values) =>
          createMutation.mutate(values, { onSuccess: () => setFormKey((k) => k + 1) })
        }
      />
    </section>
  );
}
