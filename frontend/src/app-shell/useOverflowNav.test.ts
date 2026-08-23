import { describe, expect, it } from 'vitest';
import { computeVisibleCount } from './useOverflowNav.js';

describe('computeVisibleCount', () => {
  it('fits everything when there is plenty of room', () => {
    expect(computeVisibleCount([50, 60, 70], 500, 90)).toBe(3);
  });

  it('does not reserve room for a "more" button when everything fits exactly', () => {
    expect(computeVisibleCount([50, 50, 50], 150, 90)).toBe(3);
  });

  it('drops items that do not fit alongside the "more" button', () => {
    // total (90) exceeds the container (70), so a "more" button is needed, leaving a
    // budget of 70-20=50px for items - only the first (30) fits, the second (30 more) doesn't.
    expect(computeVisibleCount([30, 30, 30], 70, 20)).toBe(1);
  });

  it('returns 0 when even the first item does not fit alongside a "more" button', () => {
    expect(computeVisibleCount([200], 100, 90)).toBe(0);
  });

  it('returns 0 for an empty item list', () => {
    expect(computeVisibleCount([], 500, 90)).toBe(0);
  });

  it('fits exactly up to the container width with no remainder', () => {
    expect(computeVisibleCount([50, 50], 100, 90)).toBe(2);
  });

  it('accounts for the gap between items - a real bug caught by browser testing', () => {
    // 8 items at ~65px each = 520px of item width alone, comfortably under a 632px container -
    // but with a 20px gap between each of the 9 things on the row (8 items + the "more" button),
    // the true width is ~520 + 8*20 = 680px, which does NOT fit. Ignoring the gap (as an earlier
    // version of this function did) would wrongly report that everything fits and let the last
    // item visually clip against the container's overflow:hidden edge instead of collapsing into
    // the "more" menu.
    const widths = [55, 63, 40, 55, 77, 94, 31, 109];
    expect(computeVisibleCount(widths, 632, 50, 20)).toBeLessThan(widths.length);
  });

  it('defaults gap to 0 for callers that do not pass one', () => {
    expect(computeVisibleCount([50, 50], 100, 90)).toBe(2);
  });
});
