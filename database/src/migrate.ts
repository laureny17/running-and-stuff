import 'dotenv/config';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(__dirname, '..', 'migrations');

interface Migration {
  name: string;
  upPath: string;
  downPath: string;
}

function loadMigrations(): Migration[] {
  const files = readdirSync(migrationsDir);
  const names = new Set(
    files.filter((file) => file.endsWith('.up.sql')).map((file) => file.replace(/\.up\.sql$/, '')),
  );

  return [...names].sort().map((name) => ({
    name,
    upPath: join(migrationsDir, `${name}.up.sql`),
    downPath: join(migrationsDir, `${name}.down.sql`),
  }));
}

async function ensureMigrationsTable(client: Client) {
  await client.query(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `);
}

async function getAppliedNames(client: Client): Promise<Set<string>> {
  const result = await client.query<{ name: string }>('select name from schema_migrations');
  return new Set(result.rows.map((row) => row.name));
}

async function up(client: Client) {
  const migrations = loadMigrations();
  const applied = await getAppliedNames(client);
  const pending = migrations.filter((m) => !applied.has(m.name));

  if (pending.length === 0) {
    console.log('no pending migrations');
    return;
  }

  for (const migration of pending) {
    const sql = readFileSync(migration.upPath, 'utf8');
    console.log(`applying ${migration.name}...`);
    await client.query('begin');
    try {
      await client.query(sql);
      await client.query('insert into schema_migrations (name) values ($1)', [migration.name]);
      await client.query('commit');
      console.log(`  applied ${migration.name}`);
    } catch (error) {
      await client.query('rollback');
      throw new Error(`migration ${migration.name} failed: ${(error as Error).message}`, {
        cause: error,
      });
    }
  }
}

async function down(client: Client) {
  const migrations = loadMigrations();
  const applied = await getAppliedNames(client);
  const lastApplied = [...migrations].reverse().find((m) => applied.has(m.name));

  if (!lastApplied) {
    console.log('no migrations to revert');
    return;
  }

  const sql = readFileSync(lastApplied.downPath, 'utf8');
  console.log(`reverting ${lastApplied.name}...`);
  await client.query('begin');
  try {
    await client.query(sql);
    await client.query('delete from schema_migrations where name = $1', [lastApplied.name]);
    await client.query('commit');
    console.log(`  reverted ${lastApplied.name}`);
  } catch (error) {
    await client.query('rollback');
    throw new Error(`revert of ${lastApplied.name} failed: ${(error as Error).message}`, {
      cause: error,
    });
  }
}

async function status(client: Client) {
  const migrations = loadMigrations();
  const applied = await getAppliedNames(client);

  for (const migration of migrations) {
    console.log(`${applied.has(migration.name) ? '[applied]' : '[pending]'} ${migration.name}`);
  }
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const command = process.argv[2] ?? 'up';
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    await ensureMigrationsTable(client);

    if (command === 'up') {
      await up(client);
    } else if (command === 'down') {
      await down(client);
    } else if (command === 'status') {
      await status(client);
    } else {
      throw new Error(`unknown command: ${command}`);
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
