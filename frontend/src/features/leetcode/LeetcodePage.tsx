import { useState } from 'react';
import { useCategory, useJoinCategory } from '../categories/queries.js';
import { useLeetcodeCategory } from './useLeetcodeCategory.js';
import { useCreateLeetcodeEntries } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { LeetcodeSummary } from './LeetcodeSummary.js';
import { LeetcodeRankings } from './LeetcodeRankings.js';
import { LeetcodeGraph } from './LeetcodeGraph.js';
import { LeetcodeFeed } from './LeetcodeFeed.js';
import { AddProblemsForm } from './AddProblemsForm.js';
import styles from './LeetcodePage.module.css';

export function LeetcodePage() {
  const { category, isPending, isError } = useLeetcodeCategory();

  if (isPending) return <LoadingState />;
  if (isError || !category) return <EmptyState text="couldn't load leetcode." />;

  return <LeetcodePageContent categoryId={category.id} />;
}

function LeetcodePageContent({ categoryId }: { categoryId: string }) {
  const { data: detail } = useCategory(categoryId);
  const joinMutation = useJoinCategory();

  return (
    <div>
      <h1 className={styles.heading}>leetcode</h1>

      {detail && !detail.joined && (
        <div className={styles.joinBanner}>
          <span className={styles.joinText}>join to log your own problems.</span>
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

      <LeetcodeSummary categoryId={categoryId} />
      <LeetcodeRankings categoryId={categoryId} />
      <LeetcodeGraph categoryId={categoryId} />
      <LeetcodeFeed categoryId={categoryId} />

      {detail?.joined && <AddProblemsSection categoryId={categoryId} />}
    </div>
  );
}

function AddProblemsSection({ categoryId }: { categoryId: string }) {
  const createMutation = useCreateLeetcodeEntries(categoryId);
  const [formKey, setFormKey] = useState(0);

  return (
    <section className={styles.addSection}>
      <h2 className={styles.addHeading}>add problems</h2>
      <AddProblemsForm
        key={formKey}
        submitting={createMutation.isPending}
        error={createMutation.isError ? "couldn't save those problems. try again." : null}
        onSubmit={(values) =>
          createMutation.mutate(values, { onSuccess: () => setFormKey((k) => k + 1) })
        }
      />
    </section>
  );
}
