export type GraphRange = '7d' | '30d' | '90d' | 'all';

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysUtc(dateStr: string, days: number): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Anchored on the server's own UTC date, so every viewer sees the same window edges. */
export function resolveDateRange(
  range: GraphRange,
  earliestDate: string | null,
): { start: string; end: string } {
  const end = todayUtc();
  if (range === 'all') {
    return { start: earliestDate ?? end, end };
  }
  const daysBack = range === '7d' ? 6 : range === '30d' ? 29 : 89; // inclusive of `end`
  return { start: addDaysUtc(end, -daysBack), end };
}

export function enumerateDates(start: string, end: string): string[] {
  const dates: string[] = [];
  for (let cur = start; cur <= end; cur = addDaysUtc(cur, 1)) {
    dates.push(cur);
  }
  return dates;
}
