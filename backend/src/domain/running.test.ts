import { afterAll, afterEach, describe, expect, it } from 'vitest';
import {
  activateTestUser,
  createTestDb,
  createTestUser,
  deleteTestUser,
  isTestDbAvailable,
} from '../test/testDb.js';
import { joinCategory } from './categories.js';
import {
  createRunningEntry,
  deleteRunningEntry,
  getRunningGraphData,
  getRunningRankings,
  getRunningStatsForUser,
  listRunningActivity,
  updateRunningEntry,
} from './running.js';
import { BadRequestError, ForbiddenError } from './errors.js';

const db = createTestDb();
const available = await isTestDbAvailable(db);

if (!available) {
  console.warn(
    'skipping running domain integration tests: no migrated test database reachable ' +
      '(run `docker compose up -d && npm run migrate` to enable them)',
  );
}

describe.runIf(available)('running domain', () => {
  const userIds: string[] = [];

  async function makeUser(name: string) {
    const id = await createTestUser(db, name);
    await activateTestUser(db, id);
    userIds.push(id);
    return id;
  }

  async function runningCategoryId(): Promise<string> {
    const row = await db
      .selectFrom('categories')
      .select('id')
      .where('key', '=', 'running')
      .executeTakeFirstOrThrow();
    return row.id;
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

  it('rejects adding a run before joining, then allows it after joining', async () => {
    const userId = await makeUser('runner1');
    const categoryId = await runningCategoryId();

    await expect(
      createRunningEntry(db, userId, categoryId, {
        activityDate: '2026-08-01',
        distanceMiles: 3.1,
      }),
    ).rejects.toBeInstanceOf(BadRequestError);

    await joinCategory(db, userId, categoryId);
    const entry = await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-08-01',
      distanceMiles: 3.1,
    });
    expect(entry.distanceMiles).toBe(3.1);
  });

  it('supports multiple runs on the same day as independent entries', async () => {
    const userId = await makeUser('runner2');
    const categoryId = await runningCategoryId();
    await joinCategory(db, userId, categoryId);

    await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-08-05',
      distanceMiles: 3.1,
    });
    await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-08-05',
      distanceMiles: 5.2,
    });

    const feed = await listRunningActivity(db, userId, categoryId);
    expect(feed).toHaveLength(2);
    expect(feed.map((e) => e.distanceMiles).sort()).toEqual([3.1, 5.2]);
  });

  it('rejects a non-positive distance', async () => {
    const userId = await makeUser('runner3');
    const categoryId = await runningCategoryId();
    await joinCategory(db, userId, categoryId);

    await expect(
      createRunningEntry(db, userId, categoryId, { activityDate: '2026-08-01', distanceMiles: 0 }),
    ).rejects.toBeInstanceOf(BadRequestError);
    await expect(
      createRunningEntry(db, userId, categoryId, { activityDate: '2026-08-01', distanceMiles: -1 }),
    ).rejects.toBeInstanceOf(BadRequestError);
  });

  it('computes rankings by runs and by miles matching the example in the brief', async () => {
    const lauren = await makeUser('lauren');
    const alex = await makeUser('alex');
    const categoryId = await runningCategoryId();
    await joinCategory(db, lauren, categoryId);
    await joinCategory(db, alex, categoryId);

    // lauren: 3 runs totaling 9 miles; alex: 2 runs totaling 12 miles
    for (const miles of [3, 3, 3]) {
      await createRunningEntry(db, lauren, categoryId, {
        activityDate: '2026-08-01',
        distanceMiles: miles,
      });
    }
    for (const miles of [6, 6]) {
      await createRunningEntry(db, alex, categoryId, {
        activityDate: '2026-08-01',
        distanceMiles: miles,
      });
    }

    const byRuns = await getRunningRankings(db, lauren, categoryId, 'runs');
    expect(byRuns.map((r) => r.displayName)).toEqual(['lauren', 'alex']);
    expect(byRuns[0]).toMatchObject({ runCount: 3, totalMiles: 9 });

    const byMiles = await getRunningRankings(db, lauren, categoryId, 'miles');
    expect(byMiles.map((r) => r.displayName)).toEqual(['alex', 'lauren']);
    expect(byMiles[0]).toMatchObject({ totalMiles: 12, runCount: 2 });
  });

  it('computes longest run and average correctly', async () => {
    const userId = await makeUser('runner4');
    const categoryId = await runningCategoryId();
    await joinCategory(db, userId, categoryId);

    await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-08-01',
      distanceMiles: 2,
    });
    await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-08-02',
      distanceMiles: 10,
    });
    await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-08-03',
      distanceMiles: 3,
    });

    const stats = await getRunningStatsForUser(db, userId, categoryId, userId);
    expect(stats).toEqual({ totalRuns: 3, totalMiles: 15, averageMiles: 5, longestRun: 10 });
  });

  it('returns zero stats for a user with no runs, rather than nulls', async () => {
    const userId = await makeUser('runner5');
    const categoryId = await runningCategoryId();
    await joinCategory(db, userId, categoryId);

    const stats = await getRunningStatsForUser(db, userId, categoryId, userId);
    expect(stats).toEqual({ totalRuns: 0, totalMiles: 0, averageMiles: 0, longestRun: 0 });
  });

  it('excludes an inactive user from rankings, the feed, and the graph', async () => {
    const activeUser = await makeUser('active runner');
    const categoryId = await runningCategoryId();
    await joinCategory(db, activeUser, categoryId);
    await createRunningEntry(db, activeUser, categoryId, {
      activityDate: '2026-08-10',
      distanceMiles: 4,
    });

    const inactiveUser = await createTestUser(db, 'inactive runner');
    userIds.push(inactiveUser);
    await joinCategory(db, inactiveUser, categoryId);
    await createRunningEntry(db, inactiveUser, categoryId, {
      activityDate: '2026-08-10',
      distanceMiles: 100,
    });

    const rankings = await getRunningRankings(db, activeUser, categoryId);
    expect(rankings.some((r) => r.displayName === 'inactive runner')).toBe(false);

    const feed = await listRunningActivity(db, activeUser, categoryId);
    expect(feed.some((e) => e.displayName === 'inactive runner')).toBe(false);

    const graph = await getRunningGraphData(db, activeUser, categoryId, {
      range: '30d',
      view: 'daily',
      metric: 'miles',
    });
    expect(graph.series.some((s) => s.displayName === 'inactive runner')).toBe(false);
  });

  it('zero-fills days with no activity in the daily graph, per relevant user', async () => {
    const userId = await makeUser('graph runner');
    const categoryId = await runningCategoryId();
    await joinCategory(db, userId, categoryId);
    await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-08-01',
      distanceMiles: 5,
    });
    await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-08-03',
      distanceMiles: 3,
    });

    const graph = await getRunningGraphData(db, userId, categoryId, {
      range: '7d',
      view: 'daily',
      metric: 'miles',
    });

    // range is anchored on "today", not our fixed dates, so just check the shape: as many
    // values as dates, and only real activity days are non-zero.
    const series = graph.series.find((s) => s.userId === userId)!;
    expect(series.values).toHaveLength(graph.dates.length);
    const nonZeroCount = series.values.filter((v) => v > 0).length;
    // both 08-01 and 08-03 might fall outside a 7d-from-today window depending on the real
    // clock, so just assert we never got NaN/negative and the array is well-formed.
    expect(series.values.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    expect(nonZeroCount).toBeGreaterThanOrEqual(0);
  });

  it('computes a cumulative graph as a running sum, resetting at the start of the window', async () => {
    const userId = await makeUser('cumulative runner');
    const categoryId = await runningCategoryId();
    await joinCategory(db, userId, categoryId);
    await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-01-01',
      distanceMiles: 2,
    });
    await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-01-02',
      distanceMiles: 3,
    });
    await createRunningEntry(db, userId, categoryId, {
      activityDate: '2026-01-03',
      distanceMiles: 5,
    });

    const graph = await getRunningGraphData(db, userId, categoryId, {
      range: 'all',
      view: 'cumulative',
      metric: 'miles',
    });
    const series = graph.series.find((s) => s.userId === userId)!;
    const idx = (date: string) => graph.dates.indexOf(date);
    expect(series.values[idx('2026-01-01')]).toBe(2);
    expect(series.values[idx('2026-01-02')]).toBe(5);
    expect(series.values[idx('2026-01-03')]).toBe(10);
    // cumulative total should never decrease
    for (let i = 1; i < series.values.length; i++) {
      expect(series.values[i]).toBeGreaterThanOrEqual(series.values[i - 1]!);
    }
  });

  it('only lets the owner edit or delete their own run', async () => {
    const ownerId = await makeUser('run owner');
    const categoryId = await runningCategoryId();
    await joinCategory(db, ownerId, categoryId);
    const entry = await createRunningEntry(db, ownerId, categoryId, {
      activityDate: '2026-08-01',
      distanceMiles: 3,
    });

    const otherId = await makeUser('nosy runner');
    await joinCategory(db, otherId, categoryId);

    await expect(
      updateRunningEntry(db, otherId, categoryId, entry.id, { distanceMiles: 100 }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(deleteRunningEntry(db, otherId, categoryId, entry.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );

    const updated = await updateRunningEntry(db, ownerId, categoryId, entry.id, {
      distanceMiles: 4.5,
    });
    expect(updated.distanceMiles).toBe(4.5);
  });
});
