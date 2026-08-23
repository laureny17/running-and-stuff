import { useState } from 'react';
import { formatActivityDate } from '../../lib/date.js';
import { useProfile } from '../profile/useProfile.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { Modal } from '../../components/Modal.js';
import { RunForm } from './RunForm.js';
import { useDeleteRunningEntry, useRunningEntries, useUpdateRunningEntry } from './queries.js';
import type { RunningEntryDto } from '../../lib/api.js';
import styles from './RunningFeed.module.css';

export function RunningFeed({ categoryId }: { categoryId: string }) {
  const { data: entries, isPending, isError } = useRunningEntries(categoryId);
  const { data: profile } = useProfile();
  const [editingEntry, setEditingEntry] = useState<RunningEntryDto | null>(null);
  const deleteMutation = useDeleteRunningEntry(categoryId);

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>recent activity</h2>

      {isPending && <LoadingState />}
      {isError && <EmptyState text="couldn't load activity." />}
      {entries && entries.length === 0 && <EmptyState text="no runs yet." />}

      {entries && entries.length > 0 && (
        <ol className={styles.list}>
          {entries.map((entry) => {
            const isOwn = entry.userId === profile?.id;
            return (
              <li className={styles.row} key={entry.id}>
                <div className={styles.info}>
                  <div className={styles.name}>{entry.displayName}</div>
                  <div className={styles.detail}>
                    {entry.distanceMiles} miles · {formatActivityDate(entry.activityDate)}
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
                        if (window.confirm('delete this run?')) {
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

      <EditRunModal
        categoryId={categoryId}
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
      />
    </section>
  );
}

function EditRunModal({
  categoryId,
  entry,
  onClose,
}: {
  categoryId: string;
  entry: RunningEntryDto | null;
  onClose: () => void;
}) {
  const updateMutation = useUpdateRunningEntry(categoryId);

  return (
    <Modal open={entry !== null} onClose={onClose} title="edit run">
      {entry && (
        <RunForm
          initialValues={{ activityDate: entry.activityDate, distanceMiles: entry.distanceMiles }}
          submitLabel="save"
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
