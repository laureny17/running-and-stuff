import { Kysely, PostgresDialect, sql } from 'kysely';
import pg from 'pg';
import type { Database } from '../db/schema.js';

pg.types.setTypeParser(1082, (value) => value);

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://postgres:password@localhost:5434/postgres';

export function createTestDb(): Kysely<Database> {
  const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}

/** True only if the schema is actually migrated, not just if postgres is reachable. */
export async function isTestDbAvailable(db: Kysely<Database>): Promise<boolean> {
  try {
    await db.selectFrom('categories').select('id').limit(1).execute();
    return true;
  } catch {
    return false;
  }
}

/**
 * Inserts a row directly into the (locally stubbed) auth.users table, which - via the
 * handle_new_user trigger - creates the matching profiles row. Exercises the real signup path
 * instead of inserting into profiles directly.
 */
export async function createTestUser(db: Kysely<Database>, displayName: string): Promise<string> {
  const id = crypto.randomUUID();
  await sql`
    insert into auth.users (id, email, raw_user_meta_data)
    values (${id}, ${`${id}@test.local`}, ${JSON.stringify({ display_name: displayName })}::jsonb)
  `.execute(db);
  return id;
}

export async function activateTestUser(db: Kysely<Database>, userId: string): Promise<void> {
  await db.updateTable('profiles').set({ activated: true }).where('id', '=', userId).execute();
}

/** Cascades to profiles, category_memberships, entries, etc. */
export async function deleteTestUser(db: Kysely<Database>, userId: string): Promise<void> {
  // a private category must have an owner (see categories_private_has_owner), so it can't be
  // left behind with created_by set to null the way a global category can - delete it outright
  // (cascading to its entries) before removing the user.
  await db
    .deleteFrom('categories')
    .where('visibility', '=', 'private')
    .where('created_by', '=', userId)
    .execute();
  await sql`delete from auth.users where id = ${userId}`.execute(db);
}
