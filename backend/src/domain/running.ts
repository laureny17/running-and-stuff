import type { Kysely, Selectable } from 'kysely';
import type { Database, EntriesTable, RunningEntriesTable } from '../db/schema.js';
import { assertActivityDateNotInFuture } from '../lib/activityDate.js';
import { enumerateDates, resolveDateRange, type GraphRange } from '../lib/dateRange.js';
import { assertCategoryReadableBy, assertCategoryWritableBy } from './categories.js';
import { BadRequestError, ForbiddenError, NotFoundError } from './errors.js';

export interface RunningEntry {
  id: string;
  categoryId: string;
  userId: string;
  displayName: string;
  activityDate: string;
  createdAt: Date;
  updatedAt: Date;
  distanceMiles: number;
}

function mapEntry(
  entryRow: Selectable<EntriesTable>,
  runningRow: Selectable<RunningEntriesTable>,
  displayName: string,
): RunningEntry {
  return {
    id: entryRow.id,
    categoryId: entryRow.category_id,
    userId: entryRow.user_id,
    displayName,
    activityDate: entryRow.activity_date,
    createdAt: entryRow.created_at,
    updatedAt: entryRow.updated_at,
    distanceMiles: Number(runningRow.distance_miles),
  };
}

function requireRunningCategory(category: { type: string }): void {
  if (category.type !== 'running') {
    throw new BadRequestError('this category does not use the running entry system');
  }
}

function validateDistance(distanceMiles: number): void {
  if (typeof distanceMiles !== 'number' || !Number.isFinite(distanceMiles) || distanceMiles <= 0) {
    throw new BadRequestError('distance must be a positive number of miles');
  }
}

export interface CreateRunningEntryInput {
  activityDate: string;
  distanceMiles: number;
}

export async function createRunningEntry(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  input: CreateRunningEntryInput,
): Promise<RunningEntry> {
  const category = await assertCategoryWritableBy(db, userId, categoryId);
  requireRunningCategory(category);
  assertActivityDateNotInFuture(input.activityDate);
  validateDistance(input.distanceMiles);

  return db.transaction().execute(async (trx) => {
    const entryRow = await trx
      .insertInto('entries')
      .values({ category_id: categoryId, user_id: userId, activity_date: input.activityDate })
      .returningAll()
      .executeTakeFirstOrThrow();

    const runningRow = await trx
      .insertInto('running_entries')
      .values({ entry_id: entryRow.id, distance_miles: String(input.distanceMiles) })
      .returningAll()
      .executeTakeFirstOrThrow();

    const profile = await trx
      .selectFrom('profiles')
      .select('display_name')
      .where('id', '=', userId)
      .executeTakeFirstOrThrow();

    return mapEntry(entryRow, runningRow, profile.display_name);
  });
}

export interface UpdateRunningEntryInput {
  activityDate?: string;
  distanceMiles?: number;
}

export async function updateRunningEntry(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  entryId: string,
  input: UpdateRunningEntryInput,
): Promise<RunningEntry> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  requireRunningCategory(category);

  const existing = await db
    .selectFrom('entries')
    .selectAll()
    .where('id', '=', entryId)
    .where('category_id', '=', categoryId)
    .executeTakeFirst();

  if (!existing) {
    throw new NotFoundError('entry not found');
  }
  if (existing.user_id !== userId) {
    throw new ForbiddenError('you can only edit your own entries');
  }
  if (input.activityDate) {
    assertActivityDateNotInFuture(input.activityDate);
  }
  if (input.distanceMiles !== undefined) {
    validateDistance(input.distanceMiles);
  }

  return db.transaction().execute(async (trx) => {
    const entryRow = input.activityDate
      ? await trx
          .updateTable('entries')
          .set({ activity_date: input.activityDate, updated_at: new Date() })
          .where('id', '=', entryId)
          .returningAll()
          .executeTakeFirstOrThrow()
      : existing;

    const runningRow =
      input.distanceMiles !== undefined
        ? await trx
            .updateTable('running_entries')
            .set({ distance_miles: String(input.distanceMiles) })
            .where('entry_id', '=', entryId)
            .returningAll()
            .executeTakeFirstOrThrow()
        : await trx
            .selectFrom('running_entries')
            .selectAll()
            .where('entry_id', '=', entryId)
            .executeTakeFirstOrThrow();

    const profile = await trx
      .selectFrom('profiles')
      .select('display_name')
      .where('id', '=', userId)
      .executeTakeFirstOrThrow();

    return mapEntry(entryRow, runningRow, profile.display_name);
  });
}

export async function deleteRunningEntry(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  entryId: string,
): Promise<void> {
  const existing = await db
    .selectFrom('entries')
    .select(['id', 'user_id'])
    .where('id', '=', entryId)
    .where('category_id', '=', categoryId)
    .executeTakeFirst();

  if (!existing) {
    throw new NotFoundError('entry not found');
  }
  if (existing.user_id !== userId) {
    throw new ForbiddenError('you can only delete your own entries');
  }

  await db.deleteFrom('entries').where('id', '=', entryId).execute();
}

export async function listRunningActivity(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  limit = 50,
): Promise<RunningEntry[]> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  requireRunningCategory(category);

  const rows = await db
    .selectFrom('entries as e')
    .innerJoin('running_entries as r', 'r.entry_id', 'e.id')
    .innerJoin('profiles as p', 'p.id', 'e.user_id')
    .where('e.category_id', '=', categoryId)
    .where('p.activated', '=', true)
    .select([
      'e.id',
      'e.category_id',
      'e.user_id',
      'e.activity_date',
      'e.created_at',
      'e.updated_at',
      'r.entry_id',
      'r.distance_miles',
      'p.display_name',
    ])
    .orderBy('e.activity_date', 'desc')
    .orderBy('e.created_at', 'desc')
    .limit(limit)
    .execute();

  return rows.map((row) => mapEntry(row, row, row.display_name));
}

export type RunningRankingMetric = 'runs' | 'miles';

export interface RunningRanking {
  userId: string;
  displayName: string;
  runCount: number;
  totalMiles: number;
  averageMiles: number;
  longestRun: number;
}

export async function getRunningRankings(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  metric: RunningRankingMetric = 'runs',
): Promise<RunningRanking[]> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  requireRunningCategory(category);

  const rows = await db
    .selectFrom('entries as e')
    .innerJoin('running_entries as r', 'r.entry_id', 'e.id')
    .innerJoin('profiles as p', 'p.id', 'e.user_id')
    .where('e.category_id', '=', categoryId)
    .where('p.activated', '=', true)
    .groupBy(['e.user_id', 'p.display_name'])
    .select((eb) => [
      'e.user_id',
      'p.display_name',
      eb.fn.countAll<number>().as('run_count'),
      eb.fn.sum<string>('r.distance_miles').as('total_miles'),
      eb.fn.avg<string>('r.distance_miles').as('average_miles'),
      eb.fn.max<string>('r.distance_miles').as('longest_run'),
    ])
    .execute();

  const rankings = rows.map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    runCount: Number(row.run_count),
    totalMiles: Number(row.total_miles),
    averageMiles: Number(row.average_miles),
    longestRun: Number(row.longest_run),
  }));

  rankings.sort((a, b) =>
    metric === 'miles' ? b.totalMiles - a.totalMiles : b.runCount - a.runCount,
  );
  return rankings;
}

export interface RunningStats {
  totalRuns: number;
  totalMiles: number;
  averageMiles: number;
  longestRun: number;
}

const emptyStats: RunningStats = { totalRuns: 0, totalMiles: 0, averageMiles: 0, longestRun: 0 };

export async function getRunningStatsForUser(
  db: Kysely<Database>,
  requestingUserId: string,
  categoryId: string,
  targetUserId: string,
): Promise<RunningStats> {
  const category = await assertCategoryReadableBy(db, requestingUserId, categoryId);
  requireRunningCategory(category);

  const row = await db
    .selectFrom('entries as e')
    .innerJoin('running_entries as r', 'r.entry_id', 'e.id')
    .where('e.category_id', '=', categoryId)
    .where('e.user_id', '=', targetUserId)
    .select((eb) => [
      eb.fn.countAll<number>().as('run_count'),
      eb.fn.sum<string | null>('r.distance_miles').as('total_miles'),
      eb.fn.avg<string | null>('r.distance_miles').as('average_miles'),
      eb.fn.max<string | null>('r.distance_miles').as('longest_run'),
    ])
    .executeTakeFirst();

  if (!row || Number(row.run_count) === 0) {
    return emptyStats;
  }

  return {
    totalRuns: Number(row.run_count),
    totalMiles: Number(row.total_miles),
    averageMiles: Number(row.average_miles),
    longestRun: Number(row.longest_run),
  };
}

export type RunningGraphMetric = 'runs' | 'miles';
export type RunningGraphView = 'daily' | 'cumulative';

export interface RunningGraphSeries {
  userId: string;
  displayName: string;
  values: number[];
}

export interface RunningGraphData {
  dates: string[];
  series: RunningGraphSeries[];
}

export async function getRunningGraphData(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  options: { range: GraphRange; view: RunningGraphView; metric: RunningGraphMetric },
): Promise<RunningGraphData> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  requireRunningCategory(category);

  const earliestRow = await db
    .selectFrom('entries')
    .where('category_id', '=', categoryId)
    .select((eb) => eb.fn.min('activity_date').as('earliest'))
    .executeTakeFirst();

  const { start, end } = resolveDateRange(options.range, earliestRow?.earliest ?? null);
  const dates = enumerateDates(start, end);

  const rows = await db
    .selectFrom('entries as e')
    .innerJoin('running_entries as r', 'r.entry_id', 'e.id')
    .innerJoin('profiles as p', 'p.id', 'e.user_id')
    .where('e.category_id', '=', categoryId)
    .where('p.activated', '=', true)
    .where('e.activity_date', '>=', start)
    .where('e.activity_date', '<=', end)
    .groupBy(['e.user_id', 'p.display_name', 'e.activity_date'])
    .select((eb) => [
      'e.user_id',
      'p.display_name',
      'e.activity_date',
      eb.fn.countAll<number>().as('run_count'),
      eb.fn.sum<string>('r.distance_miles').as('total_miles'),
    ])
    .execute();

  // relevant users = anyone (activated) with at least one run ever in this category, not just
  // within the selected range - so someone inactive-this-week still shows their flat zero line.
  const relevantUsersRows = await db
    .selectFrom('entries as e')
    .innerJoin('profiles as p', 'p.id', 'e.user_id')
    .where('e.category_id', '=', categoryId)
    .where('p.activated', '=', true)
    .select(['e.user_id', 'p.display_name'])
    .distinct()
    .execute();

  const byUserAndDate = new Map<string, Map<string, { runs: number; miles: number }>>();
  for (const row of rows) {
    if (!byUserAndDate.has(row.user_id)) {
      byUserAndDate.set(row.user_id, new Map());
    }
    byUserAndDate
      .get(row.user_id)!
      .set(row.activity_date, { runs: Number(row.run_count), miles: Number(row.total_miles) });
  }

  const series: RunningGraphSeries[] = relevantUsersRows.map((user) => {
    const perDate = byUserAndDate.get(user.user_id) ?? new Map();
    let running = 0;
    const values = dates.map((date) => {
      const entry = perDate.get(date);
      const dailyValue = entry ? (options.metric === 'miles' ? entry.miles : entry.runs) : 0;
      if (options.view === 'cumulative') {
        running += dailyValue;
        return running;
      }
      return dailyValue;
    });
    return { userId: user.user_id, displayName: user.display_name, values };
  });

  return { dates, series };
}
