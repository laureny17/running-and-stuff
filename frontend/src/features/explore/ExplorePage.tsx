import { useExploreCategories, useJoinCategory, useLeaveCategory } from '../categories/queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import styles from './ExplorePage.module.css';

function categoryMetaLine(unit: string | null, memberCount: number) {
  const members = `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`;
  return unit ? `${unit} · ${members}` : members;
}

export function ExplorePage() {
  const { data: categories, isPending, isError } = useExploreCategories();
  const joinMutation = useJoinCategory();
  const leaveMutation = useLeaveCategory();

  if (isPending) return <LoadingState />;
  if (isError) return <EmptyState text="couldn't load categories. try refreshing." />;
  if (categories.length === 0) {
    return <EmptyState text="no categories to explore yet." />;
  }

  const pendingId = joinMutation.isPending
    ? joinMutation.variables
    : leaveMutation.isPending
      ? leaveMutation.variables
      : null;

  return (
    <div>
      <h1 className={styles.heading}>explore</h1>
      <div className={styles.list}>
        {categories.map((category) => (
          <div className={styles.card} key={category.id}>
            <div className={styles.info}>
              <p className={styles.name}>{category.name}</p>
              <p className={styles.meta}>{categoryMetaLine(category.unit, category.memberCount)}</p>
            </div>
            <button
              type="button"
              className={`${styles.joinButton} ${category.joined ? styles.joinedButton : ''}`}
              disabled={pendingId === category.id}
              onClick={() =>
                category.joined
                  ? leaveMutation.mutate(category.id)
                  : joinMutation.mutate(category.id)
              }
            >
              {category.joined ? 'joined' : 'join'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
