import type { Kysely, Selectable } from 'kysely';
import type { Database, ProfilesTable } from '../db/schema.js';

export interface Profile {
  id: string;
  displayName: string;
  activated: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function mapProfile(row: Selectable<ProfilesTable>): Profile {
  return {
    id: row.id,
    displayName: row.display_name,
    activated: row.activated,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchProfileById(
  db: Kysely<Database>,
  userId: string,
): Promise<Profile | null> {
  const row = await db
    .selectFrom('profiles')
    .selectAll()
    .where('id', '=', userId)
    .executeTakeFirst();

  return row ? mapProfile(row) : null;
}

export async function updateDisplayName(
  db: Kysely<Database>,
  userId: string,
  displayName: string,
): Promise<Profile> {
  const row = await db
    .updateTable('profiles')
    .set({ display_name: displayName, updated_at: new Date() })
    .where('id', '=', userId)
    .returningAll()
    .executeTakeFirstOrThrow();

  return mapProfile(row);
}
