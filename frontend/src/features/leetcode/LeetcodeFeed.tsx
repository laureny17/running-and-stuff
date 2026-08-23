import { useState } from 'react';
import { formatActivityDate } from '../../lib/date.js';
import { useProfile } from '../profile/useProfile.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { Modal } from '../../components/Modal.js';
import { EditProblemForm } from './EditProblemForm.js';
import { useDeleteLeetcodeEntry, useLeetcodeEntries, useUpdateLeetcodeEntry } from './queries.js';
import type { LeetcodeEntryDto } from '../../lib/api.js';
import styles from './LeetcodeFeed.module.css';

const difficultyClass = {
  easy: styles.difficultyEasy,
  medium: styles.difficultyMedium,
  hard: styles.difficultyHard,
};

export function LeetcodeFeed({ categoryId }: { categoryId: string }) {
  const { data: entries, isPending, isError } = useLeetcodeEntries(categoryId);
  const { data: profile } = useProfile();
  const [editingEntry, setEditingEntry] = useState<LeetcodeEntryDto | null>(null);
  const deleteMutation = useDeleteLeetcodeEntry(categoryId);

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>recent activity</h2>

      {isPending && <LoadingState />}
      {isError && <EmptyState text="couldn't load activity." />}
      {entries && entries.length === 0 && <EmptyState text="no problems logged yet." />}

      {entries && entries.length > 0 && (
        <ol className={styles.list}>
          {entries.map((entry) => {
            const isOwn = entry.userId === profile?.id;
            return (
              <li className={styles.row} key={entry.id}>
                <div className={styles.info}>
                  <div className={styles.name}>{entry.displayName}</div>
                  <div className={styles.detail}>
                    <span className={difficultyClass[entry.difficulty]}>{entry.difficulty}</span>
                    <span>
                      · #{entry.problemNumber} · {entry.problemName}
                    </span>
                    <span>· {formatActivityDate(entry.activityDate)}</span>
                    {entry.isDuplicate && <span className={styles.duplicateTag}>duplicate</span>}
                  </div>
                </div>
                {isOwn && (
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.actionButton}
                      onClick={() => setEditingEntry(entry)}
                    >
                      edit
                    </button>
                    <button
                      type="button"
                      className={`${styles.actionButton} ${styles.deleteButton}`}
                      disabled={deleteMutation.isPending}
                      onClick={() => {
                        if (window.confirm('delete this problem?')) {
                          deleteMutation.mutate(entry.id);
                        }
                      }}
                    >
                      delete
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <EditEntryModal
        categoryId={categoryId}
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
      />
    </section>
  );
}

function EditEntryModal({
  categoryId,
  entry,
  onClose,
}: {
  categoryId: string;
  entry: LeetcodeEntryDto | null;
  onClose: () => void;
}) {
  const updateMutation = useUpdateLeetcodeEntry(categoryId);

  return (
    <Modal open={entry !== null} onClose={onClose} title="edit problem">
      {entry && (
        <EditProblemForm
          entry={entry}
          submitting={updateMutation.isPending}
          error={updateMutation.isError ? "couldn't save. try again." : null}
          onSubmit={(values) => {
            updateMutation.mutate({ entryId: entry.id, ...values }, { onSuccess: onClose });
          }}
        />
      )}
    </Modal>
  );
}
