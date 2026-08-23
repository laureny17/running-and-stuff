import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import { env } from '../env.js';
import type { Database } from './schema.js';

// node-postgres parses the DATE type into a JS Date at UTC midnight by default. Since
// activity_date is a timezone-naive calendar date (not an instant), we keep it as the raw
// 'YYYY-MM-DD' string the server sent instead - converting through Date risks a day shifting
// under a server-local-timezone-aware formatter somewhere down the line. OID 1082 is `date`.
pg.types.setTypeParser(1082, (value) => value);

export function createDb(): Kysely<Database> {
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
