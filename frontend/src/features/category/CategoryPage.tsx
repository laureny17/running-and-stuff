import { useParams } from 'react-router-dom';
import { useCategory } from '../categories/queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';

export function CategoryPage() {
  const { id } = useParams<{ id: string }>();
  const { data: category, isPending, isError } = useCategory(id ?? '');

  if (isPending) return <LoadingState />;
  if (isError) return <EmptyState text="category not found." />;

  return (
    <div>
      <h1 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>{category.name}</h1>
      <EmptyState text="this tracker is still being built." />
    </div>
  );
}
