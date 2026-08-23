import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatActivityDate, todayLocalDate } from './date.js';

describe('todayLocalDate', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses local date components, not UTC - regression guard against reverting to toISOString()', () => {
    // 11pm local time on Jan 1st that is already Jan 2nd in UTC - the classic date-off-by-one trap.
    vi.setSystemTime(new Date(2026, 0, 1, 23, 0, 0));
    expect(todayLocalDate()).toBe('2026-01-01');
  });

  it('pads single-digit months and days', () => {
    vi.setSystemTime(new Date(2026, 2, 5, 12, 0, 0));
    expect(todayLocalDate()).toBe('2026-03-05');
  });
});

describe('formatActivityDate', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 23, 12, 0, 0)); // aug 23, 2026
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('labels today', () => {
    expect(formatActivityDate('2026-08-23')).toBe('today');
  });

  it('labels yesterday, including across a month boundary', () => {
    expect(formatActivityDate('2026-08-22')).toBe('yesterday');
    vi.setSystemTime(new Date(2026, 8, 1, 12, 0, 0)); // sep 1
    expect(formatActivityDate('2026-08-31')).toBe('yesterday');
  });

  it('formats older dates as a short month/day', () => {
    expect(formatActivityDate('2026-08-01')).toBe('aug 1');
  });
});
