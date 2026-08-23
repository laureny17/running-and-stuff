/** The device's local calendar date as 'YYYY-MM-DD' - never UTC, per the product's date rules. */
export function todayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addLocalDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** "today" / "yesterday" / "aug 20" - relative to the device's local date, lowercase to match
 * the rest of the app's copy. */
export function formatActivityDate(dateStr: string): string {
  const today = todayLocalDate();
  if (dateStr === today) return 'today';
  if (dateStr === addLocalDays(today, -1)) return 'yesterday';

  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toLowerCase();
}
