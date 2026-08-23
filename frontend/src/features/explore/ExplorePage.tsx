import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useExploreCategories, useJoinCategory, useLeaveCategory } from '../categories/queries.js';
import { useCreateCategory } from '../categories/queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { Modal } from '../../components/Modal.js';
import { CreateCategoryForm } from '../categories/CreateCategoryForm.js';
import styles from './ExplorePage.module.css';

function categoryMetaLine(unit: string | null, memberCount: number) {
  const members = `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`;
  return unit ? `${unit} · ${members}` : members;
}

export function ExplorePage() {
  const { data: categories, isPending, isError } = useExploreCategories();
  const joinMutation = useJoinCategory();
  const leaveMutation = useLeaveCategory();
  const [createOpen, setCreateOpen] = useState(false);
  const membershipError = joinMutation.isError || leaveMutation.isError;

  const pendingId = joinMutation.isPending
    ? joinMutation.variables
    : leaveMutation.isPending
      ? leaveMutation.variables
      : null;

  return (
    <div>
      <h1 className={styles.heading}>explore</h1>

      {isPending && <LoadingState />}
      {isError && <EmptyState text="couldn't load categories. try refreshing." />}
      {membershipError && (
        <p className={styles.error} role="alert">
          couldn't update that category. try again.
        </p>
      )}

      {categories && categories.length === 0 && <EmptyState text="no categories to explore yet." />}

      {categories && categories.length > 0 && (
        <div className={styles.list}>
          {categories.map((category) => (
            <div className={styles.card} key={category.id}>
              <div className={styles.info}>
                <p className={styles.name}>{category.name}</p>
                <p className={styles.meta}>
                  {categoryMetaLine(category.unit, category.memberCount)}
                </p>
              </div>
              <button
                type="button"
                className={`${styles.joinButton} ${category.joined ? styles.joinedButton : ''}`}
                disabled={pendingId === category.id}
                onClick={() => {
                  joinMutation.reset();
                  leaveMutation.reset();
                  if (category.joined) {
                    leaveMutation.mutate(category.id);
                  } else {
                    joinMutation.mutate(category.id);
                  }
                }}
              >
                {category.joined ? 'joined' : 'join'}
              </button>
            </div>
          ))}
        </div>
      )}

      <button type="button" className={styles.createButton} onClick={() => setCreateOpen(true)}>
        + create category
      </button>

      <CreateCategoryModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}

function CreateCategoryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createMutation = useCreateCategory();
  const navigate = useNavigate();

  return (
    <Modal open={open} onClose={onClose} title="create category">
      <CreateCategoryForm
        submitting={createMutation.isPending}
        error={createMutation.isError ? "couldn't create that category. try again." : null}
        onSubmit={(input) =>
          createMutation.mutate(input, {
            onSuccess: (result) => {
              onClose();
              navigate(`/categories/${result.category.id}`);
            },
          })
        }
      />
    </Modal>
  );
}
