import { sql, type Kysely, type Selectable } from 'kysely';
import type {
  CategoriesTable,
  CategoryInputType,
  CategoryVisibility,
  Database,
} from '../db/schema.js';
import { BadRequestError, NotFoundError } from './errors.js';

export interface Category {
  id: string;
  key: string | null;
  type: 'running' | 'leetcode' | 'generic';
  name: string;
  visibility: CategoryVisibility;
  inputType: CategoryInputType | null;
  unit: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExploreCategory extends Category {
  joined: boolean;
  memberCount: number;
}

export interface CategoryDetail extends Category {
  joined: boolean;
  memberCount: number | null;
}

function mapCategory(row: Selectable<CategoriesTable>): Category {
  return {
    id: row.id,
    key: row.key,
    type: row.type,
    name: row.name,
    visibility: row.visibility,
    inputType: row.input_type,
    unit: row.unit,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Global categories only - private categories must never appear in Explore. */
export async function listExploreCategories(
  db: Kysely<Database>,
  userId: string,
): Promise<ExploreCategory[]> {
  const rows = await db
    .selectFrom('categories as c')
    .where('c.visibility', '=', 'global')
    .select((eb) => [
      'c.id',
      'c.key',
      'c.type',
      'c.name',
      'c.visibility',
      'c.input_type',
      'c.unit',
      'c.created_by',
      'c.created_at',
      'c.updated_at',
      eb
        .exists(
          eb
            .selectFrom('category_memberships as m')
            .whereRef('m.category_id', '=', 'c.id')
            .where('m.user_id', '=', userId)
            .select('m.id'),
        )
        .as('joined'),
      eb
        .selectFrom('category_memberships as m2')
        .whereRef('m2.category_id', '=', 'c.id')
        .select(eb.fn.countAll<number>().as('count'))
        .as('member_count'),
    ])
    .orderBy(sql`(c.key is not null)`, 'desc')
    .orderBy('c.created_at', 'asc')
    .execute();

  return rows.map((row) => ({
    ...mapCategory(row),
    joined: Boolean(row.joined),
    memberCount: Number(row.member_count),
  }));
}

/** Global categories the user has joined, plus private categories the user created. */
export async function listMyCategories(db: Kysely<Database>, userId: string): Promise<Category[]> {
  const rows = await db
    .selectFrom('categories as c')
    .leftJoin('category_memberships as m', (join) =>
      join.onRef('m.category_id', '=', 'c.id').on('m.user_id', '=', userId),
    )
    .where((eb) =>
      eb.or([
        eb.and([eb('c.visibility', '=', 'global'), eb('m.user_id', 'is not', null)]),
        eb.and([eb('c.visibility', '=', 'private'), eb('c.created_by', '=', userId)]),
      ]),
    )
    .select([
      'c.id',
      'c.key',
      'c.type',
      'c.name',
      'c.visibility',
      'c.input_type',
      'c.unit',
      'c.created_by',
      'c.created_at',
      'c.updated_at',
    ])
    .orderBy(sql`(c.key is not null)`, 'desc')
    .orderBy('c.created_at', 'asc')
    .execute();

  return rows.map(mapCategory);
}

/**
 * Fetches a category, throwing NotFoundError for a private category the user doesn't own -
 * rather than a Forbidden - so its existence is never confirmed to non-owners. Shared by every
 * domain module that touches a category (categories, entries, and later running/leetcode).
 */
export async function assertCategoryReadableBy(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
): Promise<Selectable<CategoriesTable>> {
  const row = await db
    .selectFrom('categories')
    .selectAll()
    .where('id', '=', categoryId)
    .executeTakeFirst();

  if (!row || (row.visibility === 'private' && row.created_by !== userId)) {
    throw new NotFoundError('category not found');
  }

  return row;
}

/** Like assertCategoryReadableBy, but a global category also requires active membership. */
export async function assertCategoryWritableBy(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
): Promise<Selectable<CategoriesTable>> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);

  if (category.visibility === 'global') {
    const membership = await db
      .selectFrom('category_memberships')
      .select('id')
      .where('category_id', '=', categoryId)
      .where('user_id', '=', userId)
      .executeTakeFirst();

    if (!membership) {
      throw new BadRequestError('join this category before adding activity to it');
    }
  }

  return category;
}

export async function getCategoryById(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
): Promise<CategoryDetail> {
  const row = await assertCategoryReadableBy(db, userId, categoryId);

  if (row.visibility === 'private') {
    return { ...mapCategory(row), joined: false, memberCount: null };
  }

  const membership = await db
    .selectFrom('category_memberships')
    .select('id')
    .where('category_id', '=', categoryId)
    .where('user_id', '=', userId)
    .executeTakeFirst();

  const memberCountRow = await db
    .selectFrom('category_memberships')
    .where('category_id', '=', categoryId)
    .select((eb) => eb.fn.countAll<number>().as('count'))
    .executeTakeFirstOrThrow();

  return {
    ...mapCategory(row),
    joined: Boolean(membership),
    memberCount: Number(memberCountRow.count),
  };
}

export interface CreateCategoryInput {
  name: string;
  visibility: CategoryVisibility;
  inputType: CategoryInputType;
  unit: string | null;
}

export async function createCategory(
  db: Kysely<Database>,
  userId: string,
  input: CreateCategoryInput,
): Promise<Category> {
  return db.transaction().execute(async (trx) => {
    const row = await trx
      .insertInto('categories')
      .values({
        type: 'generic',
        name: input.name,
        visibility: input.visibility,
        input_type: input.inputType,
        unit: input.unit,
        created_by: userId,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    if (input.visibility === 'global') {
      await trx
        .insertInto('category_memberships')
        .values({ category_id: row.id, user_id: userId })
        .execute();
    }

    return mapCategory(row);
  });
}

/** Idempotent - joining an already-joined category succeeds without error. */
export async function joinCategory(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
): Promise<void> {
  const category = await db
    .selectFrom('categories')
    .select(['id', 'visibility'])
    .where('id', '=', categoryId)
    .executeTakeFirst();

  if (!category) {
    throw new NotFoundError('category not found');
  }
  if (category.visibility !== 'global') {
    throw new BadRequestError('cannot join a private category');
  }

  await db
    .insertInto('category_memberships')
    .values({ category_id: categoryId, user_id: userId })
    .onConflict((oc) => oc.columns(['category_id', 'user_id']).doNothing())
    .execute();
}

/** Idempotent - leaving a category you're not a member of succeeds without error. Never
 * deletes the user's entries; those stay in place as historical data. */
export async function leaveCategory(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
): Promise<void> {
  await db
    .deleteFrom('category_memberships')
    .where('category_id', '=', categoryId)
    .where('user_id', '=', userId)
    .execute();
}
