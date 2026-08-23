import { Link } from 'react-router-dom';
import { useMyCategories } from '../categories/queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import styles from './HomePage.module.css';

function categoryHref(category: { id: string; key: string | null }): string {
  if (category.key === 'running') return '/running';
  if (category.key === 'leetcode') return '/leetcode';
  return `/categories/${category.id}`;
}

export function HomePage() {
  const { data: categories, isPending, isError } = useMyCategories();

  if (isPending) return <LoadingState />;
  if (isError) return <EmptyState text="couldn't load your categories. try refreshing." />;

  if (categories.length === 0) {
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
      <h1 className={styles.heading}>your categories</h1>
      <div className={styles.list}>
        {categories.map((category) => (
          <Link key={category.id} to={categoryHref(category)} className={styles.link}>
            {category.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
