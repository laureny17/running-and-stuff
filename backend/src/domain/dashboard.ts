import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import { listMyCategories } from './categories.js';
import { summarizeGenericEntry } from './genericEntries.js';

export interface DashboardActivityItem {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryKey: string | null;
  userId: string;
  displayName: string;
  activityDate: string;
  createdAt: Date;
  summary: string;
}

/**
 * Recent activity across every category the user actually has access to (joined global +
 * owned private) - the cross-category feed the home dashboard needs, which none of the
 * per-category feed endpoints provide on their own. Runs one query per category *type* present
 * (not per category) and merges in memory, rather than a single UNION query across three
 * differently-shaped extension tables.
 */
export async function getRecentActivity(
  db: Kysely<Database>,
  userId: string,
  limit = 30,
): Promise<DashboardActivityItem[]> {
  const myCategories = await listMyCategories(db, userId);
  const runningIds = myCategories.filter((c) => c.type === 'running').map((c) => c.id);
  const leetcodeIds = myCategories.filter((c) => c.type === 'leetcode').map((c) => c.id);
  const genericCategories = myCategories.filter((c) => c.type === 'generic');
  const genericById = new Map(genericCategories.map((c) => [c.id, c]));

  const items: DashboardActivityItem[] = [];

  if (runningIds.length > 0) {
    const rows = await db
      .selectFrom('entries as e')
      .innerJoin('running_entries as r', 'r.entry_id', 'e.id')
      .innerJoin('profiles as p', 'p.id', 'e.user_id')
      .innerJoin('categories as c', 'c.id', 'e.category_id')
      .where('e.category_id', 'in', runningIds)
      .where('p.activated', '=', true)
      .select([
        'e.id',
        'e.category_id',
        'e.user_id',
        'e.activity_date',
        'e.created_at',
        'r.distance_miles',
        'p.display_name',
        'c.name as category_name',
        'c.key as category_key',
      ])
      .orderBy('e.activity_date', 'desc')
      .orderBy('e.created_at', 'desc')
      .limit(limit)
      .execute();

    items.push(
      ...rows.map((row) => ({
        id: row.id,
        categoryId: row.category_id,
        categoryName: row.category_name,
        categoryKey: row.category_key,
        userId: row.user_id,
        displayName: row.display_name,
        activityDate: row.activity_date,
        createdAt: row.created_at,
        summary: `${Number(row.distance_miles)} miles`,
      })),
    );
  }

  if (leetcodeIds.length > 0) {
    const rows = await db
      .selectFrom('entries as e')
      .innerJoin('leetcode_entries as l', 'l.entry_id', 'e.id')
      .innerJoin('profiles as p', 'p.id', 'e.user_id')
      .innerJoin('categories as c', 'c.id', 'e.category_id')
      .where('e.category_id', 'in', leetcodeIds)
      .where('p.activated', '=', true)
      .select([
        'e.id',
        'e.category_id',
        'e.user_id',
        'e.activity_date',
        'e.created_at',
        'l.difficulty',
        'l.problem_number',
        'l.problem_name',
        'p.display_name',
        'c.name as category_name',
        'c.key as category_key',
      ])
      .orderBy('e.activity_date', 'desc')
      .orderBy('e.created_at', 'desc')
      .limit(limit)
      .execute();

    items.push(
      ...rows.map((row) => ({
        id: row.id,
        categoryId: row.category_id,
        categoryName: row.category_name,
        categoryKey: row.category_key,
        userId: row.user_id,
        displayName: row.display_name,
        activityDate: row.activity_date,
        createdAt: row.created_at,
        summary: `${row.difficulty} · #${row.problem_number} · ${row.problem_name}`,
      })),
    );
  }

  if (genericCategories.length > 0) {
    const rows = await db
      .selectFrom('entries as e')
      .innerJoin('generic_entries as g', 'g.entry_id', 'e.id')
      .innerJoin('profiles as p', 'p.id', 'e.user_id')
      .innerJoin('categories as c', 'c.id', 'e.category_id')
      .where(
        'e.category_id',
        'in',
        genericCategories.map((c) => c.id),
      )
      .where('p.activated', '=', true)
      .select([
        'e.id',
        'e.category_id',
        'e.user_id',
        'e.activity_date',
        'e.created_at',
        'g.number_value',
        'g.duration_seconds',
        'g.time_value',
        'g.boolean_value',
        'g.entry_id',
        'p.display_name',
        'c.name as category_name',
        'c.key as category_key',
      ])
      .orderBy('e.activity_date', 'desc')
      .orderBy('e.created_at', 'desc')
      .limit(limit)
      .execute();

    items.push(
      ...rows.map((row) => {
        const category = genericById.get(row.category_id)!;
        return {
          id: row.id,
          categoryId: row.category_id,
          categoryName: row.category_name,
          categoryKey: row.category_key,
          userId: row.user_id,
          displayName: row.display_name,
          activityDate: row.activity_date,
          createdAt: row.created_at,
          summary: summarizeGenericEntry(
            { inputType: category.inputType!, unit: category.unit },
            row,
          ),
        };
      }),
    );
  }

  items.sort((a, b) => {
    if (a.activityDate !== b.activityDate) {
      return a.activityDate < b.activityDate ? 1 : -1;
    }
    return a.createdAt < b.createdAt ? 1 : -1;
  });

  return items.slice(0, limit);
}
