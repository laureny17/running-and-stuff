import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(__dirname, '..', 'migrations');

function nextSequence(): string {
  if (!existsSync(migrationsDir)) {
    return '0001';
  }
  const files = readdirSync(migrationsDir).filter((f) => f.endsWith('.up.sql'));
  const max = files.reduce((acc, file) => {
    const match = /^(\d+)_/.exec(file);
    return match ? Math.max(acc, Number(match[1])) : acc;
  }, 0);
  return String(max + 1).padStart(4, '0');
}

function main() {
  const description = process.argv.slice(2).join('_');
  if (!description) {
    throw new Error('usage: npm run migrate:create -- <description>');
  }

  const slug = description
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const name = `${nextSequence()}_${slug}`;

  mkdirSync(migrationsDir, { recursive: true });
  writeFileSync(join(migrationsDir, `${name}.up.sql`), '-- up migration\n');
  writeFileSync(join(migrationsDir, `${name}.down.sql`), '-- down migration\n');

  console.log(`created migrations/${name}.up.sql and .down.sql`);
}

main();
