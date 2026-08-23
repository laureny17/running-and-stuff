import { EmptyState } from '../../components/EmptyState.js';

export function RunningPage() {
  return (
    <div>
      <h1 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>running</h1>
      <EmptyState text="the running tracker is still being built." />
    </div>
  );
}
