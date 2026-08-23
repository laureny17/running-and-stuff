import { sql, type Kysely, type Selectable } from 'kysely';
import type {
  Database,
  EntriesTable,
  LeetcodeDifficulty,
  LeetcodeEntriesTable,
} from '../db/schema.js';
import { assertActivityDateNotInFuture } from '../lib/activityDate.js';
import { enumerateDates, resolveDateRange, type GraphRange } from '../lib/dateRange.js';
import { assertCategoryReadableBy, assertCategoryWritableBy } from './categories.js';
import { BadRequestError, ForbiddenError, NotFoundError } from './errors.js';

export type { LeetcodeDifficulty };

export interface LeetcodeEntry {
  id: string;
  categoryId: string;
  userId: string;
  displayName: string;
  activityDate: string;
  createdAt: Date;
  updatedAt: Date;
  difficulty: LeetcodeDifficulty;
  problemNumber: number;
  problemName: string;
  isDuplicate: boolean;
}

function mapEntry(
  entryRow: Selectable<EntriesTable>,
  leetcodeRow: Selectable<LeetcodeEntriesTable>,
  displayName: string,
  isDuplicate: boolean,
): LeetcodeEntry {
  return {
    id: entryRow.id,
    categoryId: entryRow.category_id,
    userId: entryRow.user_id,
    displayName,
    activityDate: entryRow.activity_date,
    createdAt: entryRow.created_at,
    updatedAt: entryRow.updated_at,
    difficulty: leetcodeRow.difficulty,
    problemNumber: leetcodeRow.problem_number,
    problemName: leetcodeRow.problem_name,
    isDuplicate,
  };
}

function requireLeetcodeCategory(category: { type: string }): void {
  if (category.type !== 'leetcode') {
    throw new BadRequestError('this category does not use the leetcode entry system');
  }
}

export interface ProblemInput {
  difficulty: LeetcodeDifficulty;
  problemNumber: number;
  problemName: string;
}

/** A problem is a duplicate if this user already has an earlier entry for the same number -
 * "earlier" meaning created first, not necessarily the same activity_date. */
async function isDuplicateProblem(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  problemNumber: number,
): Promise<boolean> {
  const existing = await db
    .selectFrom('entries as e')
    .innerJoin('leetcode_entries as l', 'l.entry_id', 'e.id')
    .where('e.category_id', '=', categoryId)
    .where('e.user_id', '=', userId)
    .where('l.problem_number', '=', problemNumber)
    .select('e.id')
    .executeTakeFirst();
  return Boolean(existing);
}

export interface CreateLeetcodeEntriesInput {
  activityDate: string;
  problems: ProblemInput[];
}

/** Creates every problem in the batch as its own independent entry, sharing one activity_date. */
export async function createLeetcodeEntries(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  input: CreateLeetcodeEntriesInput,
): Promise<LeetcodeEntry[]> {
  const category = await assertCategoryWritableBy(db, userId, categoryId);
  requireLeetcodeCategory(category);
  assertActivityDateNotInFuture(input.activityDate);
  if (input.problems.length === 0) {
    throw new BadRequestError('at least one problem is required');
  }

  return db.transaction().execute(async (trx) => {
    const profile = await trx
      .selectFrom('profiles')
      .select('display_name')
      .where('id', '=', userId)
      .executeTakeFirstOrThrow();

    const results: LeetcodeEntry[] = [];
    for (const problem of input.problems) {
      const duplicate = await isDuplicateProblem(trx, userId, categoryId, problem.problemNumber);

      const entryRow = await trx
        .insertInto('entries')
        .values({ category_id: categoryId, user_id: userId, activity_date: input.activityDate })
        .returningAll()
        .executeTakeFirstOrThrow();

      const leetcodeRow = await trx
        .insertInto('leetcode_entries')
        .values({
          entry_id: entryRow.id,
          difficulty: problem.difficulty,
          problem_number: problem.problemNumber,
          problem_name: problem.problemName,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      results.push(mapEntry(entryRow, leetcodeRow, profile.display_name, duplicate));
    }
    return results;
  });
}

export interface UpdateLeetcodeEntryInput {
  activityDate?: string;
  difficulty?: LeetcodeDifficulty;
  problemNumber?: number;
  problemName?: string;
}

export async function updateLeetcodeEntry(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  entryId: string,
  input: UpdateLeetcodeEntryInput,
): Promise<LeetcodeEntry> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  requireLeetcodeCategory(category);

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

  return db.transaction().execute(async (trx) => {
    const entryRow = input.activityDate
      ? await trx
          .updateTable('entries')
          .set({ activity_date: input.activityDate, updated_at: new Date() })
          .where('id', '=', entryId)
          .returningAll()
          .executeTakeFirstOrThrow()
      : existing;

    const leetcodeUpdates: Partial<{
      difficulty: LeetcodeDifficulty;
      problem_number: number;
      problem_name: string;
    }> = {};
    if (input.difficulty) leetcodeUpdates.difficulty = input.difficulty;
    if (input.problemNumber !== undefined) leetcodeUpdates.problem_number = input.problemNumber;
    if (input.problemName !== undefined) leetcodeUpdates.problem_name = input.problemName;

    const leetcodeRow =
      Object.keys(leetcodeUpdates).length > 0
        ? await trx
            .updateTable('leetcode_entries')
            .set(leetcodeUpdates)
            .where('entry_id', '=', entryId)
            .returningAll()
            .executeTakeFirstOrThrow()
        : await trx
            .selectFrom('leetcode_entries')
            .selectAll()
            .where('entry_id', '=', entryId)
            .executeTakeFirstOrThrow();

    const profile = await trx
      .selectFrom('profiles')
      .select('display_name')
      .where('id', '=', userId)
      .executeTakeFirstOrThrow();

    const duplicate = await isDuplicateProblemExcludingSelf(
      trx,
      userId,
      categoryId,
      leetcodeRow.problem_number,
      entryId,
    );

    return mapEntry(entryRow, leetcodeRow, profile.display_name, duplicate);
  });
}

async function isDuplicateProblemExcludingSelf(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  problemNumber: number,
  selfEntryId: string,
): Promise<boolean> {
  const earlier = await db
    .selectFrom('entries as e')
    .innerJoin('leetcode_entries as l', 'l.entry_id', 'e.id')
    .where('e.category_id', '=', categoryId)
    .where('e.user_id', '=', userId)
    .where('l.problem_number', '=', problemNumber)
    .where('e.id', '!=', selfEntryId)
    .select('e.created_at')
    .execute();

  if (earlier.length === 0) return false;

  const self = await db
    .selectFrom('entries')
    .select('created_at')
    .where('id', '=', selfEntryId)
    .executeTakeFirstOrThrow();

  return earlier.some((row) => row.created_at < self.created_at);
}

export async function deleteLeetcodeEntry(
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

export async function listLeetcodeActivity(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  limit = 50,
): Promise<LeetcodeEntry[]> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  requireLeetcodeCategory(category);

  const rows = await db
    .selectFrom('entries as e')
    .innerJoin('leetcode_entries as l', 'l.entry_id', 'e.id')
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
      'l.entry_id',
      'l.difficulty',
      'l.problem_number',
      'l.problem_name',
      'p.display_name',
      sql<boolean>`row_number() over (partition by e.user_id, l.problem_number order by e.created_at asc) > 1`.as(
        'is_duplicate',
      ),
    ])
    .orderBy('e.activity_date', 'desc')
    .orderBy('e.created_at', 'desc')
    .limit(limit)
    .execute();

  return rows.map((row) => mapEntry(row, row, row.display_name, row.is_duplicate));
}

export type LeetcodeRankingMetric = 'total' | LeetcodeDifficulty;

export interface LeetcodeRanking {
  userId: string;
  displayName: string;
  total: number;
  easy: number;
  medium: number;
  hard: number;
}

export async function getLeetcodeRankings(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  metric: LeetcodeRankingMetric = 'total',
): Promise<LeetcodeRanking[]> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  requireLeetcodeCategory(category);

  const rows = await db
    .selectFrom('entries as e')
    .innerJoin('leetcode_entries as l', 'l.entry_id', 'e.id')
    .innerJoin('profiles as p', 'p.id', 'e.user_id')
    .where('e.category_id', '=', categoryId)
    .where('p.activated', '=', true)
    .groupBy(['e.user_id', 'p.display_name'])
    .select((eb) => [
      'e.user_id',
      'p.display_name',
      eb.fn.countAll<number>().as('total'),
      eb.fn.sum<number>(sql`case when l.difficulty = 'easy' then 1 else 0 end`).as('easy'),
      eb.fn.sum<number>(sql`case when l.difficulty = 'medium' then 1 else 0 end`).as('medium'),
      eb.fn.sum<number>(sql`case when l.difficulty = 'hard' then 1 else 0 end`).as('hard'),
    ])
    .execute();

  const rankings = rows.map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    total: Number(row.total),
    easy: Number(row.easy),
    medium: Number(row.medium),
    hard: Number(row.hard),
  }));

  rankings.sort((a, b) => b[metric] - a[metric]);
  return rankings;
}

export async function getLeetcodeStatsForUser(
  db: Kysely<Database>,
  requestingUserId: string,
  categoryId: string,
  targetUserId: string,
): Promise<Omit<LeetcodeRanking, 'userId' | 'displayName'>> {
  const category = await assertCategoryReadableBy(db, requestingUserId, categoryId);
  requireLeetcodeCategory(category);

  const row = await db
    .selectFrom('entries as e')
    .innerJoin('leetcode_entries as l', 'l.entry_id', 'e.id')
    .where('e.category_id', '=', categoryId)
    .where('e.user_id', '=', targetUserId)
    .select((eb) => [
      eb.fn.countAll<number>().as('total'),
      eb.fn.sum<number>(sql`case when l.difficulty = 'easy' then 1 else 0 end`).as('easy'),
      eb.fn.sum<number>(sql`case when l.difficulty = 'medium' then 1 else 0 end`).as('medium'),
      eb.fn.sum<number>(sql`case when l.difficulty = 'hard' then 1 else 0 end`).as('hard'),
    ])
    .executeTakeFirst();

  if (!row || Number(row.total) === 0) {
    return { total: 0, easy: 0, medium: 0, hard: 0 };
  }

  return {
    total: Number(row.total),
    easy: Number(row.easy),
    medium: Number(row.medium),
    hard: Number(row.hard),
  };
}

export type LeetcodeGraphMetric = 'total' | LeetcodeDifficulty;
export type LeetcodeGraphView = 'daily' | 'cumulative';

export interface LeetcodeGraphSeries {
  userId: string;
  displayName: string;
  values: number[];
}

export interface LeetcodeGraphData {
  dates: string[];
  series: LeetcodeGraphSeries[];
}

export async function getLeetcodeGraphData(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  options: { range: GraphRange; view: LeetcodeGraphView; metric: LeetcodeGraphMetric },
): Promise<LeetcodeGraphData> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  requireLeetcodeCategory(category);

  const earliestRow = await db
    .selectFrom('entries')
    .where('category_id', '=', categoryId)
    .select((eb) => eb.fn.min('activity_date').as('earliest'))
    .executeTakeFirst();

  const { start, end } = resolveDateRange(options.range, earliestRow?.earliest ?? null);
  const dates = enumerateDates(start, end);

  let query = db
    .selectFrom('entries as e')
    .innerJoin('leetcode_entries as l', 'l.entry_id', 'e.id')
    .innerJoin('profiles as p', 'p.id', 'e.user_id')
    .where('e.category_id', '=', categoryId)
    .where('p.activated', '=', true)
    .where('e.activity_date', '>=', start)
    .where('e.activity_date', '<=', end);

  if (options.metric !== 'total') {
    query = query.where('l.difficulty', '=', options.metric);
  }

  const rows = await query
    .groupBy(['e.user_id', 'p.display_name', 'e.activity_date'])
    .select((eb) => [
      'e.user_id',
      'p.display_name',
      'e.activity_date',
      eb.fn.countAll<number>().as('count'),
    ])
    .execute();

  const relevantUsersRows = await db
    .selectFrom('entries as e')
    .innerJoin('profiles as p', 'p.id', 'e.user_id')
    .where('e.category_id', '=', categoryId)
    .where('p.activated', '=', true)
    .select(['e.user_id', 'p.display_name'])
    .distinct()
    .execute();

  const byUserAndDate = new Map<string, Map<string, number>>();
  for (const row of rows) {
    if (!byUserAndDate.has(row.user_id)) {
      byUserAndDate.set(row.user_id, new Map());
    }
    byUserAndDate.get(row.user_id)!.set(row.activity_date, Number(row.count));
  }

  const series: LeetcodeGraphSeries[] = relevantUsersRows.map((user) => {
    const perDate = byUserAndDate.get(user.user_id) ?? new Map();
    let running = 0;
    const values = dates.map((date) => {
      const dailyValue = perDate.get(date) ?? 0;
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
