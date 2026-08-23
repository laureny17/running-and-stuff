import { afterAll, afterEach, describe, expect, it } from 'vitest';
import {
  activateTestUser,
  createTestDb,
  createTestUser,
  deleteTestUser,
  isTestDbAvailable,
} from '../test/testDb.js';
import { createCategory, joinCategory } from './categories.js';
import {
  createGenericEntry,
  deleteGenericEntry,
  listGenericEntries,
  updateGenericEntry,
} from './genericEntries.js';
import { BadRequestError, ForbiddenError, NotFoundError } from './errors.js';

const db = createTestDb();
const available = await isTestDbAvailable(db);

if (!available) {
  console.warn(
    'skipping generic entries domain integration tests: no migrated test database reachable ' +
      '(run `docker compose up -d && npm run migrate` to enable them)',
  );
}

describe.runIf(available)('generic entries domain', () => {
  const userIds: string[] = [];

  async function makeUser(name: string) {
    const id = await createTestUser(db, name);
    await activateTestUser(db, id);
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

  it('creates, lists, updates, and deletes a number entry in a private category', async () => {
    const userId = await makeUser('water tracker');
    const category = await createCategory(db, userId, {
      name: 'water',
      visibility: 'private',
      inputType: 'number',
      unit: 'bottles',
    });

    const created = await createGenericEntry(db, userId, category.id, {
      activityDate: '2026-08-01',
      value: 3,
    });
    expect(created.value).toBe(3);

    const list = await listGenericEntries(db, userId, category.id);
    expect(list).toHaveLength(1);
    expect(list[0]?.value).toBe(3);

    const updated = await updateGenericEntry(db, userId, category.id, created.id, { value: 5 });
    expect(updated.value).toBe(5);

    await deleteGenericEntry(db, userId, category.id, created.id);
    expect(await listGenericEntries(db, userId, category.id)).toHaveLength(0);
  });

  it('supports multiple entries on the same activity date, not a daily aggregate', async () => {
    const userId = await makeUser('multi entry user');
    const category = await createCategory(db, userId, {
      name: 'pages read',
      visibility: 'private',
      inputType: 'number',
      unit: 'pages',
    });

    await createGenericEntry(db, userId, category.id, { activityDate: '2026-08-05', value: 10 });
    await createGenericEntry(db, userId, category.id, { activityDate: '2026-08-05', value: 20 });

    const list = await listGenericEntries(db, userId, category.id);
    expect(list).toHaveLength(2);
    expect(list.map((e) => e.value).sort()).toEqual([10, 20]);
  });

  it('validates duration, time, and boolean values against the category input type', async () => {
    const userId = await makeUser('input type user');
    const duration = await createCategory(db, userId, {
      name: 'meditation',
      visibility: 'private',
      inputType: 'duration',
      unit: null,
    });
    const time = await createCategory(db, userId, {
      name: 'wake up',
      visibility: 'private',
      inputType: 'time',
      unit: null,
    });
    const bool = await createCategory(db, userId, {
      name: 'worked out',
      visibility: 'private',
      inputType: 'boolean',
      unit: null,
    });

    const durationEntry = await createGenericEntry(db, userId, duration.id, {
      activityDate: '2026-08-01',
      value: 1500,
    });
    expect(durationEntry.value).toBe(1500);
    await expect(
      createGenericEntry(db, userId, duration.id, { activityDate: '2026-08-01', value: 12.5 }),
    ).rejects.toBeInstanceOf(BadRequestError);

    const timeEntry = await createGenericEntry(db, userId, time.id, {
      activityDate: '2026-08-01',
      value: '07:32',
    });
    expect(timeEntry.value).toBe('07:32:00');
    await expect(
      createGenericEntry(db, userId, time.id, { activityDate: '2026-08-01', value: '25:99' }),
    ).rejects.toBeInstanceOf(BadRequestError);

    const boolEntry = await createGenericEntry(db, userId, bool.id, {
      activityDate: '2026-08-01',
      value: true,
    });
    expect(boolEntry.value).toBe(true);
    await expect(
      createGenericEntry(db, userId, bool.id, { activityDate: '2026-08-01', value: 'yes' }),
    ).rejects.toBeInstanceOf(BadRequestError);
  });

  it('rejects a future activity date', async () => {
    const userId = await makeUser('future dater');
    const category = await createCategory(db, userId, {
      name: 'reading',
      visibility: 'private',
      inputType: 'number',
      unit: 'pages',
    });

    await expect(
      createGenericEntry(db, userId, category.id, { activityDate: '2099-01-01', value: 1 }),
    ).rejects.toBeInstanceOf(BadRequestError);
  });

  it('requires membership before adding to a global category', async () => {
    const ownerId = await makeUser('global creator');
    const category = await createCategory(db, ownerId, {
      name: 'push-ups',
      visibility: 'global',
      inputType: 'number',
      unit: 'reps',
    });

    const otherId = await makeUser('non member');
    await expect(
      createGenericEntry(db, otherId, category.id, { activityDate: '2026-08-01', value: 10 }),
    ).rejects.toBeInstanceOf(BadRequestError);

    await joinCategory(db, otherId, category.id);
    const entry = await createGenericEntry(db, otherId, category.id, {
      activityDate: '2026-08-01',
      value: 10,
    });
    expect(entry.value).toBe(10);
  });

  it('excludes an inactive user entries from the feed', async () => {
    const ownerId = await makeUser('feed owner');
    const category = await createCategory(db, ownerId, {
      name: 'push-ups 2',
      visibility: 'global',
      inputType: 'number',
      unit: 'reps',
    });
    await createGenericEntry(db, ownerId, category.id, { activityDate: '2026-08-01', value: 5 });

    const inactiveId = await createTestUser(db, 'inactive poster');
    userIds.push(inactiveId);
    await joinCategory(db, inactiveId, category.id);
    await createGenericEntry(db, inactiveId, category.id, {
      activityDate: '2026-08-01',
      value: 99,
    });

    const feed = await listGenericEntries(db, ownerId, category.id);
    expect(feed).toHaveLength(1);
    expect(feed[0]?.value).toBe(5);
  });

  it('only lets the owner edit or delete their own entry', async () => {
    const ownerId = await makeUser('entry owner');
    const category = await createCategory(db, ownerId, {
      name: 'push-ups 3',
      visibility: 'global',
      inputType: 'number',
      unit: 'reps',
    });
    const entry = await createGenericEntry(db, ownerId, category.id, {
      activityDate: '2026-08-01',
      value: 5,
    });

    const otherId = await makeUser('nosy user');
    await joinCategory(db, otherId, category.id);

    await expect(
      updateGenericEntry(db, otherId, category.id, entry.id, { value: 100 }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(deleteGenericEntry(db, otherId, category.id, entry.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('throws not found for an entry id that does not belong to the category', async () => {
    const userId = await makeUser('wrong category user');
    const categoryA = await createCategory(db, userId, {
      name: 'a',
      visibility: 'private',
      inputType: 'number',
      unit: 'x',
    });
    const categoryB = await createCategory(db, userId, {
      name: 'b',
      visibility: 'private',
      inputType: 'number',
      unit: 'x',
    });
    const entry = await createGenericEntry(db, userId, categoryA.id, {
      activityDate: '2026-08-01',
      value: 1,
    });

    await expect(deleteGenericEntry(db, userId, categoryB.id, entry.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
