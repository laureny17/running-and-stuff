import { afterAll, afterEach, describe, expect, it } from 'vitest';
import {
  activateTestUser,
  createTestDb,
  createTestUser,
  deleteTestUser,
  isTestDbAvailable,
} from '../test/testDb.js';
import {
  createCategory,
  getCategoryById,
  joinCategory,
  leaveCategory,
  listExploreCategories,
  listMyCategories,
} from './categories.js';
import { NotFoundError, BadRequestError } from './errors.js';

const db = createTestDb();
const available = await isTestDbAvailable(db);

if (!available) {
  console.warn(
    'skipping categories domain integration tests: no migrated test database reachable ' +
      '(run `docker compose up -d && npm run migrate` to enable them)',
  );
}

describe.runIf(available)('categories domain', () => {
  const userIds: string[] = [];

  async function makeUser(name: string, { activated = true } = {}) {
    const id = await createTestUser(db, name);
    if (activated) await activateTestUser(db, id);
    userIds.push(id);
    return id;
  }

  afterEach(async () => {
    while (userIds.length) {
      const id = userIds.pop();
      if (id) await deleteTestUser(db, id);
    }
  });

  afterAll(async () => {
    await db.destroy();
  });

  it('lists running and leetcode as global explore categories, unjoined by default', async () => {
    const userId = await makeUser('explorer');
    const categories = await listExploreCategories(db, userId);
    const keys = categories.map((c) => c.key);

    expect(keys).toContain('running');
    expect(keys).toContain('leetcode');
    expect(categories.every((c) => c.visibility === 'global')).toBe(true);
    expect(categories.find((c) => c.key === 'running')?.joined).toBe(false);
  });

  it('never lists a private category in explore', async () => {
    const ownerId = await makeUser('owner');
    await createCategory(db, ownerId, {
      name: 'my secret water log',
      visibility: 'private',
      inputType: 'number',
      unit: 'bottles',
    });

    const otherUserId = await makeUser('other');
    const categories = await listExploreCategories(db, otherUserId);

    expect(categories.some((c) => c.name === 'my secret water log')).toBe(false);
  });

  it('auto-joins the creator of a new global category, but not a private one', async () => {
    const userId = await makeUser('creator');

    const global = await createCategory(db, userId, {
      name: 'push-ups',
      visibility: 'global',
      inputType: 'number',
      unit: 'reps',
    });
    const global_detail = await getCategoryById(db, userId, global.id);
    expect(global_detail.joined).toBe(true);
    expect(global_detail.memberCount).toBe(1);

    const priv = await createCategory(db, userId, {
      name: 'private thing',
      visibility: 'private',
      inputType: 'boolean',
      unit: null,
    });
    const privDetail = await getCategoryById(db, userId, priv.id);
    expect(privDetail.joined).toBe(false);
    expect(privDetail.memberCount).toBeNull();
  });

  it('hides another user private category as not found instead of forbidden', async () => {
    const ownerId = await makeUser('owner2');
    const category = await createCategory(db, ownerId, {
      name: 'diary',
      visibility: 'private',
      inputType: 'boolean',
      unit: null,
    });

    const otherId = await makeUser('intruder');
    await expect(getCategoryById(db, otherId, category.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('lets a user join and leave a global category, without erroring on repeat calls', async () => {
    const userId = await makeUser('joiner');
    const running = (await listExploreCategories(db, userId)).find((c) => c.key === 'running')!;

    await joinCategory(db, userId, running.id);
    await joinCategory(db, userId, running.id); // idempotent
    expect((await getCategoryById(db, userId, running.id)).joined).toBe(true);
    expect(await listMyCategories(db, userId)).toEqual(
      expect.arrayContaining([expect.objectContaining({ key: 'running' })]),
    );

    await leaveCategory(db, userId, running.id);
    await leaveCategory(db, userId, running.id); // idempotent
    expect((await getCategoryById(db, userId, running.id)).joined).toBe(false);
    expect(await listMyCategories(db, userId)).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ key: 'running' })]),
    );
  });

  it('rejects joining a private category', async () => {
    const ownerId = await makeUser('owner3');
    const category = await createCategory(db, ownerId, {
      name: 'sleep',
      visibility: 'private',
      inputType: 'duration',
      unit: null,
    });

    const otherId = await makeUser('wannabe joiner');
    await expect(joinCategory(db, otherId, category.id)).rejects.toBeInstanceOf(BadRequestError);
  });

  it('lists a mix of joined global categories and own private categories, built-ins first', async () => {
    const userId = await makeUser('mixed user');
    const running = (await listExploreCategories(db, userId)).find((c) => c.key === 'running')!;
    await joinCategory(db, userId, running.id);
    await createCategory(db, userId, {
      name: 'reading',
      visibility: 'private',
      inputType: 'number',
      unit: 'pages',
    });

    const mine = await listMyCategories(db, userId);
    const names = mine.map((c) => c.name);
    expect(names).toContain('running');
    expect(names).toContain('reading');
    expect(mine[0]?.key).toBe('running');
  });

  it('does not list an unjoined global category in my categories', async () => {
    const userId = await makeUser('non-joiner');
    const mine = await listMyCategories(db, userId);
    expect(mine.some((c) => c.key === 'leetcode')).toBe(false);
  });
});
