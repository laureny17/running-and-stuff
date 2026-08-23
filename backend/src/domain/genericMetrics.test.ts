import { afterAll, afterEach, describe, expect, it } from 'vitest';
import {
  activateTestUser,
  createTestDb,
  createTestUser,
  deleteTestUser,
  isTestDbAvailable,
} from '../test/testDb.js';
import { createCategory, joinCategory } from './categories.js';
import { createGenericEntry } from './genericEntries.js';
import {
  getGenericGraphData,
  getGenericRankings,
  getGenericStatsForUser,
} from './genericMetrics.js';

const db = createTestDb();
const available = await isTestDbAvailable(db);

if (!available) {
  console.warn(
    'skipping generic metrics domain integration tests: no migrated test database reachable ' +
      '(run `docker compose up -d && npm run migrate` to enable them)',
  );
}

describe.runIf(available)('generic metrics domain', () => {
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

  it('computes number stats: total, average, count, average per active day', async () => {
    const userId = await makeUser('water drinker');
    const category = await createCategory(db, userId, {
      name: 'water',
      visibility: 'private',
      inputType: 'number',
      unit: 'bottles',
    });

    await createGenericEntry(db, userId, category.id, { activityDate: '2026-08-01', value: 2 });
    await createGenericEntry(db, userId, category.id, { activityDate: '2026-08-01', value: 3 });
    await createGenericEntry(db, userId, category.id, { activityDate: '2026-08-02', value: 5 });

    const stats = await getGenericStatsForUser(db, userId, category.id, userId);
    expect(stats.count).toBe(3);
    expect(stats.total).toBe(10);
    expect(stats.average).toBeCloseTo(10 / 3);
    expect(stats.averagePerActiveDay).toBe(5); // 10 total over 2 distinct days
  });

  it('computes boolean stats: completed count and percentage', async () => {
    const userId = await makeUser('gym goer');
    const category = await createCategory(db, userId, {
      name: 'gym',
      visibility: 'private',
      inputType: 'boolean',
      unit: null,
    });

    await createGenericEntry(db, userId, category.id, { activityDate: '2026-08-01', value: true });
    await createGenericEntry(db, userId, category.id, { activityDate: '2026-08-02', value: false });
    await createGenericEntry(db, userId, category.id, { activityDate: '2026-08-03', value: true });

    const stats = await getGenericStatsForUser(db, userId, category.id, userId);
    expect(stats).toMatchObject({ count: 3, completedCount: 2, completionPercentage: 67 });
  });

  it('returns count-only stats for a time category, with no invented aggregate', async () => {
    const userId = await makeUser('early riser');
    const category = await createCategory(db, userId, {
      name: 'wake up',
      visibility: 'private',
      inputType: 'time',
      unit: null,
    });

    await createGenericEntry(db, userId, category.id, {
      activityDate: '2026-08-01',
      value: '07:00',
    });

    const stats = await getGenericStatsForUser(db, userId, category.id, userId);
    expect(stats.count).toBe(1);
    expect(stats.total).toBeNull();
    expect(stats.average).toBeNull();
  });

  it('returns null rankings and graph for a time category', async () => {
    const userId = await makeUser('time category owner');
    const category = await createCategory(db, userId, {
      name: 'wake up 2',
      visibility: 'global',
      inputType: 'time',
      unit: null,
    });

    expect(await getGenericRankings(db, userId, category.id)).toBeNull();
    expect(
      await getGenericGraphData(db, userId, category.id, { view: 'daily', range: '30d' }),
    ).toBeNull();
  });

  it('ranks a global number category by total, and excludes inactive users', async () => {
    const lauren = await makeUser('lauren');
    const alex = await makeUser('alex');
    const category = await createCategory(db, lauren, {
      name: 'pages read',
      visibility: 'global',
      inputType: 'number',
      unit: 'pages',
    });
    await joinCategory(db, alex, category.id);

    await createGenericEntry(db, lauren, category.id, { activityDate: '2026-08-01', value: 10 });
    await createGenericEntry(db, alex, category.id, { activityDate: '2026-08-01', value: 50 });

    const inactiveUser = await createTestUser(db, 'inactive reader');
    userIds.push(inactiveUser);
    await joinCategory(db, inactiveUser, category.id);
    await createGenericEntry(db, inactiveUser, category.id, {
      activityDate: '2026-08-01',
      value: 999,
    });

    const rankings = await getGenericRankings(db, lauren, category.id);
    expect(rankings).not.toBeNull();
    expect(rankings!.map((r) => r.displayName)).toEqual(['alex', 'lauren']);
    expect(rankings!.some((r) => r.displayName === 'inactive reader')).toBe(false);
  });

  it('zero-fills the daily graph and computes a cumulative running total', async () => {
    const userId = await makeUser('graph user');
    const category = await createCategory(db, userId, {
      name: 'pushups',
      visibility: 'private',
      inputType: 'number',
      unit: 'reps',
    });
    await createGenericEntry(db, userId, category.id, { activityDate: '2026-01-01', value: 10 });
    await createGenericEntry(db, userId, category.id, { activityDate: '2026-01-03', value: 20 });

    const graph = await getGenericGraphData(db, userId, category.id, {
      view: 'cumulative',
      range: 'all',
    });
    const series = graph!.series.find((s) => s.userId === userId)!;
    const idx = (date: string) => graph!.dates.indexOf(date);
    expect(series.values[idx('2026-01-01')]).toBe(10);
    expect(series.values[idx('2026-01-02')]).toBe(10);
    expect(series.values[idx('2026-01-03')]).toBe(30);
  });
});
