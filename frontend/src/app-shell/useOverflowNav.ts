import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/**
 * Given how wide each item is, the flex gap between them, and how much space is available,
 * returns how many items (from the start) fit without needing a "more" control - or fewer, if
 * a "more" control is needed to reach the rest, since that control (plus the gap before it)
 * also takes up space. Pure so it's unit-testable without a real layout engine (jsdom reports 0
 * for every offsetWidth, so this can't be verified through the DOM-measuring hook below in
 * tests - only in a real browser).
 */
export function computeVisibleCount(
  itemWidths: number[],
  containerWidth: number,
  moreButtonWidth: number,
  gap = 0,
): number {
  const n = itemWidths.length;
  if (n === 0) return 0;

  const totalWithoutMore = itemWidths.reduce((sum, w) => sum + w, 0) + gap * (n - 1);
  if (totalWithoutMore <= containerWidth) {
    return n; // everything fits - no "more" button needed at all
  }

  let used = 0;
  let count = 0;
  for (const width of itemWidths) {
    const usedWithItem = used + (count > 0 ? gap : 0) + width;
    const usedWithMoreAfter = usedWithItem + gap + moreButtonWidth;
    if (usedWithMoreAfter > containerWidth) break;
    used = usedWithItem;
    count++;
  }
  return count;
}

/**
 * Measures nav items in a hidden row to decide how many fit in the visible container, moving
 * the rest behind a "more" control instead of letting the nav wrap or scroll. `measureRef` must
 * be attached to a row rendering the same items (with the same CSS gap) absolutely positioned/
 * hidden so it doesn't affect layout, but still reports real widths.
 */
export function useOverflowNav<T>(
  items: T[],
  containerRef: RefObject<HTMLElement | null>,
  moreButtonWidth = 90,
): { visibleCount: number; measureRef: RefObject<HTMLDivElement | null> } {
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(items.length);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;

    function recalc() {
      if (!container || !measure) return;
      const widths = Array.from(measure.children).map((el) => (el as HTMLElement).offsetWidth);
      const gap = parseFloat(getComputedStyle(measure).columnGap) || 0;
      setVisibleCount(computeVisibleCount(widths, container.clientWidth, moreButtonWidth, gap));
    }

    recalc();
    const observer = new ResizeObserver(recalc);
    observer.observe(container);
    return () => observer.disconnect();
  }, [items, containerRef, moreButtonWidth]);

  return { visibleCount, measureRef };
}
