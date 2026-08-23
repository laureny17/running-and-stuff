import { sql, type Kysely } from 'kysely';
import type { CategoryInputType, Database } from '../db/schema.js';
import { enumerateDates, resolveDateRange, type GraphRange } from '../lib/dateRange.js';
import { assertCategoryReadableBy } from './categories.js';
import { BadRequestError } from './errors.js';

function requireGenericCategory(category: {
  type: string;
  input_type: CategoryInputType | null;
}): CategoryInputType {
  if (category.type !== 'generic' || !category.input_type) {
    throw new BadRequestError('this category does not use the generic entry system');
  }
  return category.input_type;
}

/**
 * Metrics generated from the input type rather than a user-defined formula, per the brief:
 * number/duration -> total, average (per entry and per active day), count; boolean -> completed
 * count, completion percentage, count; time -> count only (no invented aggregate like "total
 * time" - a time category is primarily a tracker/history).
 */
export interface GenericStats {
  count: number;
  total: number | null;
  average: number | null;
  averagePerActiveDay: number | null;
  completedCount: number | null;
  completionPercentage: number | null;
}

const emptyStats: GenericStats = {
  count: 0,
  total: null,
  average: null,
  averagePerActiveDay: null,
  completedCount: null,
  completionPercentage: null,
};

/** Time categories have no ranking-worthy metric - "not a nonsensical aggregate", per the brief. */
export function supportsAggregateMetrics(inputType: CategoryInputType): boolean {
  return inputType !== 'time';
}

export async function getGenericStatsForUser(
  db: Kysely<Database>,
  requestingUserId: string,
  categoryId: string,
  targetUserId: string,
): Promise<GenericStats> {
  const category = await assertCategoryReadableBy(db, requestingUserId, categoryId);
  const inputType = requireGenericCategory(category);

  if (inputType === 'time') {
    const row = await db
      .selectFrom('entries')
      .where('category_id', '=', categoryId)
      .where('user_id', '=', targetUserId)
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .executeTakeFirst();
    return { ...emptyStats, count: Number(row?.count ?? 0) };
  }

  if (inputType === 'boolean') {
    const row = await db
      .selectFrom('entries as e')
      .innerJoin('generic_entries as g', 'g.entry_id', 'e.id')
      .where('e.category_id', '=', categoryId)
      .where('e.user_id', '=', targetUserId)
      .select((eb) => [
        eb.fn.countAll<number>().as('count'),
        eb.fn.sum<number>(sql`case when g.boolean_value then 1 else 0 end`).as('completed'),
      ])
      .executeTakeFirst();

    const count = Number(row?.count ?? 0);
    const completedCount = Number(row?.completed ?? 0);
    if (count === 0) return emptyStats;
    return {
      ...emptyStats,
      count,
      completedCount,
      completionPercentage: Math.round((completedCount / count) * 100),
    };
  }

  const valueColumn = inputType === 'number' ? 'g.number_value' : 'g.duration_seconds';
  const row = await db
    .selectFrom('entries as e')
    .innerJoin('generic_entries as g', 'g.entry_id', 'e.id')
    .where('e.category_id', '=', categoryId)
    .where('e.user_id', '=', targetUserId)
    .select((eb) => [
      eb.fn.countAll<number>().as('count'),
      eb.fn.sum<string | null>(valueColumn).as('total'),
      eb.fn.avg<string | null>(valueColumn).as('average'),
      eb.fn.count<number>('e.activity_date').distinct().as('active_days'),
    ])
    .executeTakeFirst();

  const count = Number(row?.count ?? 0);
  if (count === 0) return emptyStats;
  const total = Number(row!.total);
  const activeDays = Number(row!.active_days) || 1;

  return {
    ...emptyStats,
    count,
    total,
    average: Number(row!.average),
    averagePerActiveDay: total / activeDays,
  };
}

export interface GenericRanking extends GenericStats {
  userId: string;
  displayName: string;
}

/** null when the category's input type doesn't support a ranking-worthy metric (time). */
export async function getGenericRankings(
  db: Kysely<Database>,
  requestingUserId: string,
  categoryId: string,
): Promise<GenericRanking[] | null> {
  const category = await assertCategoryReadableBy(db, requestingUserId, categoryId);
  const inputType = requireGenericCategory(category);

  if (!supportsAggregateMetrics(inputType)) {
    return null;
  }

  if (inputType === 'boolean') {
    const rows = await db
      .selectFrom('entries as e')
      .innerJoin('generic_entries as g', 'g.entry_id', 'e.id')
      .innerJoin('profiles as p', 'p.id', 'e.user_id')
      .where('e.category_id', '=', categoryId)
      .where('p.activated', '=', true)
      .groupBy(['e.user_id', 'p.display_name'])
      .select((eb) => [
        'e.user_id',
        'p.display_name',
        eb.fn.countAll<number>().as('count'),
        eb.fn.sum<number>(sql`case when g.boolean_value then 1 else 0 end`).as('completed'),
      ])
      .execute();

    const rankings = rows.map((row) => {
      const count = Number(row.count);
      const completedCount = Number(row.completed);
      return {
        userId: row.user_id,
        displayName: row.display_name,
        ...emptyStats,
        count,
        completedCount,
        completionPercentage: count > 0 ? Math.round((completedCount / count) * 100) : 0,
      };
    });
    rankings.sort((a, b) => (b.completedCount ?? 0) - (a.completedCount ?? 0));
    return rankings;
  }

  const valueColumn = inputType === 'number' ? 'g.number_value' : 'g.duration_seconds';
  const rows = await db
    .selectFrom('entries as e')
    .innerJoin('generic_entries as g', 'g.entry_id', 'e.id')
    .innerJoin('profiles as p', 'p.id', 'e.user_id')
    .where('e.category_id', '=', categoryId)
    .where('p.activated', '=', true)
    .groupBy(['e.user_id', 'p.display_name'])
    .select((eb) => [
      'e.user_id',
      'p.display_name',
      eb.fn.countAll<number>().as('count'),
      eb.fn.sum<string>(valueColumn).as('total'),
      eb.fn.avg<string>(valueColumn).as('average'),
      eb.fn.count<number>('e.activity_date').distinct().as('active_days'),
    ])
    .execute();

  const rankings = rows.map((row) => {
    const total = Number(row.total);
    const activeDays = Number(row.active_days) || 1;
    return {
      userId: row.user_id,
      displayName: row.display_name,
      ...emptyStats,
      count: Number(row.count),
      total,
      average: Number(row.average),
      averagePerActiveDay: total / activeDays,
    };
  });
  rankings.sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
  return rankings;
}

export interface GenericGraphSeries {
  userId: string;
  displayName: string;
  values: number[];
}

export interface GenericGraphData {
  dates: string[];
  series: GenericGraphSeries[];
}

/** null for time categories - see supportsAggregateMetrics. */
export async function getGenericGraphData(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  options: { range: GraphRange; view: 'daily' | 'cumulative' },
): Promise<GenericGraphData | null> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  const inputType = requireGenericCategory(category);

  if (!supportsAggregateMetrics(inputType)) {
    return null;
  }

  const earliestRow = await db
    .selectFrom('entries')
    .where('category_id', '=', categoryId)
    .select((eb) => eb.fn.min('activity_date').as('earliest'))
    .executeTakeFirst();

  const { start, end } = resolveDateRange(options.range, earliestRow?.earliest ?? null);
  const dates = enumerateDates(start, end);

  const valueExpr =
    inputType === 'number'
      ? sql`g.number_value`
      : inputType === 'duration'
        ? sql`g.duration_seconds`
        : sql`case when g.boolean_value then 1 else 0 end`;

  const rows = await db
    .selectFrom('entries as e')
    .innerJoin('generic_entries as g', 'g.entry_id', 'e.id')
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
      eb.fn.sum<string>(valueExpr).as('total'),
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
    byUserAndDate.get(row.user_id)!.set(row.activity_date, Number(row.total));
  }

  const series: GenericGraphSeries[] = relevantUsersRows.map((user) => {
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
