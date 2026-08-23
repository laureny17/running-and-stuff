import type { Kysely, Selectable } from 'kysely';
import type {
  CategoryInputType,
  Database,
  EntriesTable,
  GenericEntriesTable,
} from '../db/schema.js';
import { assertActivityDateNotInFuture } from '../lib/activityDate.js';
import { assertCategoryReadableBy, assertCategoryWritableBy } from './categories.js';
import { BadRequestError, ForbiddenError, NotFoundError } from './errors.js';

export type GenericValue = number | string | boolean;

export interface GenericEntry {
  id: string;
  categoryId: string;
  userId: string;
  displayName: string;
  activityDate: string;
  createdAt: Date;
  updatedAt: Date;
  value: GenericValue;
}

function buildGenericColumns(inputType: CategoryInputType, value: GenericValue) {
  switch (inputType) {
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new BadRequestError('value must be a non-negative number for this category');
      }
      return {
        number_value: String(value),
        duration_seconds: null,
        time_value: null,
        boolean_value: null,
      };
    }
    case 'duration': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
        throw new BadRequestError(
          'value must be a non-negative whole number of seconds for this category',
        );
      }
      return { number_value: null, duration_seconds: value, time_value: null, boolean_value: null };
    }
    case 'time': {
      if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) {
        throw new BadRequestError('value must be a time in HH:MM format for this category');
      }
      return { number_value: null, duration_seconds: null, time_value: value, boolean_value: null };
    }
    case 'boolean': {
      if (typeof value !== 'boolean') {
        throw new BadRequestError('value must be true or false for this category');
      }
      return { number_value: null, duration_seconds: null, time_value: null, boolean_value: value };
    }
  }
}

function extractValue(
  inputType: CategoryInputType,
  row: Selectable<GenericEntriesTable>,
): GenericValue {
  switch (inputType) {
    case 'number':
      return Number(row.number_value);
    case 'duration':
      return row.duration_seconds as number;
    case 'time':
      return row.time_value as string;
    case 'boolean':
      return row.boolean_value as boolean;
  }
}

/** Human-readable one-liner for a generic entry, e.g. "3 bottles" or "25 min" - shared with the
 * home dashboard's cross-category feed so it doesn't invent its own formatting rules. */
export function summarizeGenericEntry(
  category: { inputType: CategoryInputType; unit: string | null },
  genericRow: Selectable<GenericEntriesTable>,
): string {
  const value = extractValue(category.inputType, genericRow);
  switch (category.inputType) {
    case 'number':
      return category.unit ? `${value} ${category.unit}` : String(value);
    case 'duration':
      return `${Math.round((value as number) / 60)} min`;
    case 'time':
      return String(value);
    case 'boolean':
      return value ? 'done' : 'not done';
  }
}

function mapEntry(
  entryRow: Selectable<EntriesTable>,
  genericRow: Selectable<GenericEntriesTable>,
  inputType: CategoryInputType,
  displayName: string,
): GenericEntry {
  return {
    id: entryRow.id,
    categoryId: entryRow.category_id,
    userId: entryRow.user_id,
    displayName,
    activityDate: entryRow.activity_date,
    createdAt: entryRow.created_at,
    updatedAt: entryRow.updated_at,
    value: extractValue(inputType, genericRow),
  };
}

async function requireGenericCategory(category: {
  type: string;
  input_type: CategoryInputType | null;
}): Promise<CategoryInputType> {
  if (category.type !== 'generic' || !category.input_type) {
    throw new BadRequestError('this category does not use the generic entry system');
  }
  return category.input_type;
}

export interface CreateGenericEntryInput {
  activityDate: string;
  value: GenericValue;
}

export async function createGenericEntry(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  input: CreateGenericEntryInput,
): Promise<GenericEntry> {
  const category = await assertCategoryWritableBy(db, userId, categoryId);
  const inputType = await requireGenericCategory(category);
  assertActivityDateNotInFuture(input.activityDate);
  const columns = buildGenericColumns(inputType, input.value);

  return db.transaction().execute(async (trx) => {
    const entryRow = await trx
      .insertInto('entries')
      .values({ category_id: categoryId, user_id: userId, activity_date: input.activityDate })
      .returningAll()
      .executeTakeFirstOrThrow();

    const genericRow = await trx
      .insertInto('generic_entries')
      .values({ entry_id: entryRow.id, ...columns })
      .returningAll()
      .executeTakeFirstOrThrow();

    const profile = await trx
      .selectFrom('profiles')
      .select('display_name')
      .where('id', '=', userId)
      .executeTakeFirstOrThrow();

    return mapEntry(entryRow, genericRow, inputType, profile.display_name);
  });
}

export interface UpdateGenericEntryInput {
  activityDate?: string;
  value?: GenericValue;
}

export async function updateGenericEntry(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  entryId: string,
  input: UpdateGenericEntryInput,
): Promise<GenericEntry> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  const inputType = await requireGenericCategory(category);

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

    const genericRow =
      input.value !== undefined
        ? await trx
            .updateTable('generic_entries')
            .set(buildGenericColumns(inputType, input.value))
            .where('entry_id', '=', entryId)
            .returningAll()
            .executeTakeFirstOrThrow()
        : await trx
            .selectFrom('generic_entries')
            .selectAll()
            .where('entry_id', '=', entryId)
            .executeTakeFirstOrThrow();

    const profile = await trx
      .selectFrom('profiles')
      .select('display_name')
      .where('id', '=', userId)
      .executeTakeFirstOrThrow();

    return mapEntry(entryRow, genericRow, inputType, profile.display_name);
  });
}

export async function deleteGenericEntry(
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

export async function listGenericEntries(
  db: Kysely<Database>,
  userId: string,
  categoryId: string,
  limit = 50,
): Promise<GenericEntry[]> {
  const category = await assertCategoryReadableBy(db, userId, categoryId);
  const inputType = await requireGenericCategory(category);

  const rows = await db
    .selectFrom('entries as e')
    .innerJoin('generic_entries as g', 'g.entry_id', 'e.id')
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
      'g.entry_id',
      'g.number_value',
      'g.duration_seconds',
      'g.time_value',
      'g.boolean_value',
      'p.display_name',
    ])
    .orderBy('e.activity_date', 'desc')
    .orderBy('e.created_at', 'desc')
    .limit(limit)
    .execute();

  return rows.map((row) =>
    mapEntry(
      row,
      {
        entry_id: row.entry_id,
        number_value: row.number_value,
        duration_seconds: row.duration_seconds,
        time_value: row.time_value,
        boolean_value: row.boolean_value,
      },
      inputType,
      row.display_name,
    ),
  );
}
