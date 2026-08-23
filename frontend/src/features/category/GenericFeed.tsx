import { useState } from 'react';
import { formatActivityDate } from '../../lib/date.js';
import { useProfile } from '../profile/useProfile.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { Modal } from '../../components/Modal.js';
import { GenericEntryForm } from './GenericEntryForm.js';
import { useDeleteGenericEntry, useGenericEntries, useUpdateGenericEntry } from './queries.js';
import type { CategoryInputType, GenericEntryDto } from '../../lib/api.js';
import styles from './GenericFeed.module.css';

function formatValue(
  inputType: CategoryInputType,
  unit: string | null,
  value: GenericEntryDto['value'],
): string {
  switch (inputType) {
    case 'number':
      return unit ? `${value} ${unit}` : String(value);
    case 'duration':
      return `${Math.round((value as number) / 60)} min`;
    case 'time':
      return String(value).slice(0, 5);
    case 'boolean':
      return value ? 'done' : 'not done';
  }
}

export function GenericFeed({
  categoryId,
  inputType,
  unit,
}: {
  categoryId: string;
  inputType: CategoryInputType;
  unit: string | null;
}) {
  const { data: entries, isPending, isError } = useGenericEntries(categoryId);
  const { data: profile } = useProfile();
  const [editingEntry, setEditingEntry] = useState<GenericEntryDto | null>(null);
  const deleteMutation = useDeleteGenericEntry(categoryId);

  if (isPending) return <LoadingState />;
  if (isError) return <EmptyState text="couldn't load activity." />;
  if (entries.length === 0) return <EmptyState text="no entries yet." />;

  return (
    <>
      <ol className={styles.list}>
        {entries.map((entry) => {
          const isOwn = entry.userId === profile?.id;
          return (
            <li className={styles.row} key={entry.id}>
              <div className={styles.info}>
                <div className={styles.name}>{entry.displayName}</div>
                <div className={styles.detail}>
                  {formatValue(inputType, unit, entry.value)} ·{' '}
                  {formatActivityDate(entry.activityDate)}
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
                      if (window.confirm('delete this entry?')) {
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

      <EditEntryModal
        categoryId={categoryId}
        inputType={inputType}
        unit={unit}
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
      />
    </>
  );
}

function EditEntryModal({
  categoryId,
  inputType,
  unit,
  entry,
  onClose,
}: {
  categoryId: string;
  inputType: CategoryInputType;
  unit: string | null;
  entry: GenericEntryDto | null;
  onClose: () => void;
}) {
  const updateMutation = useUpdateGenericEntry(categoryId);

  return (
    <Modal open={entry !== null} onClose={onClose} title="edit entry">
      {entry && (
        <GenericEntryForm
          inputType={inputType}
          unit={unit}
          initialValues={{ activityDate: entry.activityDate, value: entry.value }}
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
