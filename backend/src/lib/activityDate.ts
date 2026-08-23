import { z } from 'zod';
import { BadRequestError } from '../domain/errors.js';

/** Format-only validation (real calendar date, not just YYYY-MM-DD shape). Used at API boundaries. */
export const activityDateSchema = z.string().refine((value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}, 'activity date must be a valid date in YYYY-MM-DD format');

/**
 * We don't store a user's timezone (see README), so "today" is inherently fuzzy across a group
 * of friends in different timezones. Rather than compare against the server's own UTC date
 * (which would reject a legitimate "today" entry from anyone far enough east of UTC), this
 * allows anything up to 24h ahead of the server's current date - generous enough to cover every
 * real-world UTC offset, while still catching genuinely wrong dates (a mistyped year, etc.).
 */
export function assertActivityDateNotInFuture(activityDate: string): void {
  const maxAllowed = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (activityDate > maxAllowed) {
    throw new BadRequestError('activity date cannot be in the future');
  }
}
