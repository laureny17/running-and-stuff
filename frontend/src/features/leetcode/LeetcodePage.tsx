import { EmptyState } from '../../components/EmptyState.js';

export function LeetcodePage() {
  return (
    <div>
      <h1 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>leetcode</h1>
      <EmptyState text="the leetcode tracker is still being built." />
    </div>
  );
}
