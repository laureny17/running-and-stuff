import { Link } from 'react-router-dom';
import { useMyCategories } from '../categories/queries.js';
import { useDashboardActivity } from './useDashboardActivity.js';
import { formatActivityDate } from '../../lib/date.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import styles from './HomePage.module.css';

function categoryHref(category: { id: string; key: string | null }): string {
  if (category.key === 'running') return '/running';
  if (category.key === 'leetcode') return '/leetcode';
  return `/categories/${category.id}`;
}

export function HomePage() {
  const categoriesQuery = useMyCategories();

  if (categoriesQuery.isPending) return <LoadingState />;
  if (categoriesQuery.isError) {
    return <EmptyState text="couldn't load your categories. try refreshing." />;
  }

  if (categoriesQuery.data.length === 0) {
    return (
      <EmptyState
        text="you haven't joined any categories yet."
        actionLabel="explore categories"
        actionTo="/explore"
      />
    );
  }

  return (
    <div>
      <h1 className={styles.heading}>home</h1>
      <RecentActivity />

      <section className={styles.section}>
        <h2 className={styles.sectionHeading}>your categories</h2>
        <div className={styles.list}>
          {categoriesQuery.data.map((category) => (
            <Link key={category.id} to={categoryHref(category)} className={styles.link}>
              {category.name}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function RecentActivity() {
  const { data: activity, isPending, isError } = useDashboardActivity();

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionHeading}>recent activity</h2>

      {isPending && <LoadingState />}
      {isError && <EmptyState text="couldn't load recent activity." />}
      {activity && activity.length === 0 && <EmptyState text="nothing here yet." />}

      {activity && activity.length > 0 && (
        <div className={styles.activityList}>
          {activity.map((item) => (
            <div className={styles.activityRow} key={item.id}>
              <div className={styles.activityCategory}>{item.categoryName}</div>
              <div className={styles.activityDetail}>
                <span className={styles.activityName}>{item.displayName}</span> · {item.summary} ·{' '}
                {formatActivityDate(item.activityDate)}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
