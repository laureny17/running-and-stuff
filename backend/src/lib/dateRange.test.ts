import { describe, expect, it, vi } from 'vitest';
import { addDaysUtc, enumerateDates, resolveDateRange } from './dateRange.js';

describe('addDaysUtc', () => {
  it('adds days within a month', () => {
    expect(addDaysUtc('2026-08-01', 5)).toBe('2026-08-06');
  });

  it('subtracts days across a month boundary', () => {
    expect(addDaysUtc('2026-08-01', -1)).toBe('2026-07-31');
  });

  it('crosses a year boundary', () => {
    expect(addDaysUtc('2025-12-31', 1)).toBe('2026-01-01');
  });
});

describe('enumerateDates', () => {
  it('lists every day in an inclusive range', () => {
    expect(enumerateDates('2026-08-01', '2026-08-04')).toEqual([
      '2026-08-01',
      '2026-08-02',
      '2026-08-03',
      '2026-08-04',
    ]);
  });

  it('returns a single day for a same-day range', () => {
    expect(enumerateDates('2026-08-01', '2026-08-01')).toEqual(['2026-08-01']);
  });
});

describe('resolveDateRange', () => {
  const fixedNow = new Date('2026-08-23T15:00:00Z');

  it('resolves 7d as 6 days back through today, inclusive', () => {
    vi.useFakeTimers().setSystemTime(fixedNow);
    expect(resolveDateRange('7d', null)).toEqual({ start: '2026-08-17', end: '2026-08-23' });
    vi.useRealTimers();
  });

  it('resolves 30d and 90d similarly', () => {
    vi.useFakeTimers().setSystemTime(fixedNow);
    expect(resolveDateRange('30d', null).start).toBe('2026-07-25');
    expect(resolveDateRange('90d', null).start).toBe('2026-05-26');
    vi.useRealTimers();
  });

  it('resolves "all" using the earliest entry date, or today if there is none', () => {
    vi.useFakeTimers().setSystemTime(fixedNow);
    expect(resolveDateRange('all', '2025-01-01')).toEqual({
      start: '2025-01-01',
      end: '2026-08-23',
    });
    expect(resolveDateRange('all', null)).toEqual({ start: '2026-08-23', end: '2026-08-23' });
    vi.useRealTimers();
  });
});
