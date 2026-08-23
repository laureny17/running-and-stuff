export function LoadingState({ text = 'loading...' }: { text?: string }) {
  return (
    <div
      role="status"
      style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--color-muted)' }}
    >
      {text}
    </div>
  );
}
