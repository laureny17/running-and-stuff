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
  createLeetcodeEntries,
  deleteLeetcodeEntry,
  getLeetcodeGraphData,
  getLeetcodeRankings,
  getLeetcodeStatsForUser,
  listLeetcodeActivity,
  updateLeetcodeEntry,
} from './leetcode.js';
import { BadRequestError, ForbiddenError } from './errors.js';

const db = createTestDb();
const available = await isTestDbAvailable(db);

if (!available) {
  console.warn(
    'skipping leetcode domain integration tests: no migrated test database reachable ' +
      '(run `docker compose up -d && npm run migrate` to enable them)',
  );
}

describe.runIf(available)('leetcode domain', () => {
  const userIds: string[] = [];

  async function makeUser(name: string) {
    const id = await createTestUser(db, name);
    await activateTestUser(db, id);
    userIds.push(id);
    return id;
  }

  async function leetcodeCategoryId(): Promise<string> {
    const row = await db
      .selectFrom('categories')
      .select('id')
      .where('key', '=', 'leetcode')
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

  it('creates multiple problems in one submission as independent entries', async () => {
    const userId = await makeUser('coder1');
    const categoryId = await leetcodeCategoryId();
    await joinCategory(db, userId, categoryId);

    const entries = await createLeetcodeEntries(db, userId, categoryId, {
      activityDate: '2026-08-23',
      problems: [
        { difficulty: 'easy', problemNumber: 1, problemName: 'two sum' },
        { difficulty: 'medium', problemNumber: 3, problemName: 'longest substring' },
        { difficulty: 'hard', problemNumber: 42, problemName: 'trapping rain water' },
      ],
    });

    expect(entries).toHaveLength(3);
    expect(entries.every((e) => e.activityDate === '2026-08-23')).toBe(true);
    expect(entries.every((e) => e.isDuplicate === false)).toBe(true);

    const feed = await listLeetcodeActivity(db, userId, categoryId);
    expect(feed).toHaveLength(3);
  });

  it('rejects submitting before joining and an empty problem list', async () => {
    const userId = await makeUser('coder2');
    const categoryId = await leetcodeCategoryId();

    await expect(
      createLeetcodeEntries(db, userId, categoryId, {
        activityDate: '2026-08-23',
        problems: [{ difficulty: 'easy', problemNumber: 1, problemName: 'two sum' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestError);

    await joinCategory(db, userId, categoryId);
    await expect(
      createLeetcodeEntries(db, userId, categoryId, { activityDate: '2026-08-23', problems: [] }),
    ).rejects.toBeInstanceOf(BadRequestError);
  });

  it('allows duplicate problem numbers but marks every entry after the first', async () => {
    const userId = await makeUser('coder3');
    const categoryId = await leetcodeCategoryId();
    await joinCategory(db, userId, categoryId);

    const first = await createLeetcodeEntries(db, userId, categoryId, {
      activityDate: '2026-08-20',
      problems: [{ difficulty: 'easy', problemNumber: 1, problemName: 'two sum' }],
    });
    expect(first[0]!.isDuplicate).toBe(false);

    const second = await createLeetcodeEntries(db, userId, categoryId, {
      activityDate: '2026-08-23',
      problems: [{ difficulty: 'easy', problemNumber: 1, problemName: 'two sum (again)' }],
    });
    expect(second[0]!.isDuplicate).toBe(true);

    const feed = await listLeetcodeActivity(db, userId, categoryId);
    expect(feed).toHaveLength(2);
    const original = feed.find((e) => e.id === first[0]!.id)!;
    const dupe = feed.find((e) => e.id === second[0]!.id)!;
    expect(original.isDuplicate).toBe(false);
    expect(dupe.isDuplicate).toBe(true);
  });

  it('counts duplicates toward totals, per the documented recommendation', async () => {
    const userId = await makeUser('coder4');
    const categoryId = await leetcodeCategoryId();
    await joinCategory(db, userId, categoryId);

    await createLeetcodeEntries(db, userId, categoryId, {
      activityDate: '2026-08-20',
      problems: [
        { difficulty: 'easy', problemNumber: 1, problemName: 'two sum' },
        { difficulty: 'easy', problemNumber: 1, problemName: 'two sum again' },
      ],
    });

    const stats = await getLeetcodeStatsForUser(db, userId, categoryId, userId);
    expect(stats).toEqual({ total: 2, easy: 2, medium: 0, hard: 0 });
  });

  it('computes rankings by total and by individual difficulty', async () => {
    const lauren = await makeUser('lauren');
    const alex = await makeUser('alex');
    const categoryId = await leetcodeCategoryId();
    await joinCategory(db, lauren, categoryId);
    await joinCategory(db, alex, categoryId);

    await createLeetcodeEntries(db, lauren, categoryId, {
      activityDate: '2026-08-01',
      problems: [
        { difficulty: 'easy', problemNumber: 1, problemName: 'a' },
        { difficulty: 'easy', problemNumber: 2, problemName: 'b' },
        { difficulty: 'medium', problemNumber: 3, problemName: 'c' },
      ],
    });
    await createLeetcodeEntries(db, alex, categoryId, {
      activityDate: '2026-08-01',
      problems: [
        { difficulty: 'medium', problemNumber: 4, problemName: 'd' },
        { difficulty: 'hard', problemNumber: 5, problemName: 'e' },
      ],
    });

    const byTotal = await getLeetcodeRankings(db, lauren, categoryId, 'total');
    expect(byTotal.map((r) => r.displayName)).toEqual(['lauren', 'alex']);
    expect(byTotal[0]).toMatchObject({ total: 3, easy: 2, medium: 1, hard: 0 });

    const byMedium = await getLeetcodeRankings(db, lauren, categoryId, 'medium');
    // both have 1 medium; either order is fine, just check counts
    expect(byMedium.find((r) => r.displayName === 'lauren')?.medium).toBe(1);
    expect(byMedium.find((r) => r.displayName === 'alex')?.medium).toBe(1);

    const byHard = await getLeetcodeRankings(db, lauren, categoryId, 'hard');
    expect(byHard[0]).toMatchObject({ displayName: 'alex', hard: 1 });
  });

  it('excludes an inactive user from rankings, feed, and graph', async () => {
    const activeUser = await makeUser('active coder');
    const categoryId = await leetcodeCategoryId();
    await joinCategory(db, activeUser, categoryId);
    await createLeetcodeEntries(db, activeUser, categoryId, {
      activityDate: '2026-08-10',
      problems: [{ difficulty: 'easy', problemNumber: 1, problemName: 'a' }],
    });

    const inactiveUser = await createTestUser(db, 'inactive coder');
    userIds.push(inactiveUser);
    await joinCategory(db, inactiveUser, categoryId);
    await createLeetcodeEntries(db, inactiveUser, categoryId, {
      activityDate: '2026-08-10',
      problems: [{ difficulty: 'hard', problemNumber: 99, problemName: 'z' }],
    });

    const rankings = await getLeetcodeRankings(db, activeUser, categoryId);
    expect(rankings.some((r) => r.displayName === 'inactive coder')).toBe(false);

    const feed = await listLeetcodeActivity(db, activeUser, categoryId);
    expect(feed.some((e) => e.displayName === 'inactive coder')).toBe(false);

    const graph = await getLeetcodeGraphData(db, activeUser, categoryId, {
      range: '30d',
      view: 'daily',
      metric: 'total',
    });
    expect(graph.series.some((s) => s.displayName === 'inactive coder')).toBe(false);
  });

  it('filters the graph by difficulty when a specific metric is requested', async () => {
    const userId = await makeUser('graph coder');
    const categoryId = await leetcodeCategoryId();
    await joinCategory(db, userId, categoryId);
    await createLeetcodeEntries(db, userId, categoryId, {
      activityDate: '2026-01-01',
      problems: [
        { difficulty: 'easy', problemNumber: 1, problemName: 'a' },
        { difficulty: 'hard', problemNumber: 2, problemName: 'b' },
      ],
    });

    const totalGraph = await getLeetcodeGraphData(db, userId, categoryId, {
      range: 'all',
      view: 'cumulative',
      metric: 'total',
    });
    const easyGraph = await getLeetcodeGraphData(db, userId, categoryId, {
      range: 'all',
      view: 'cumulative',
      metric: 'easy',
    });

    const totalSeries = totalGraph.series.find((s) => s.userId === userId)!;
    const easySeries = easyGraph.series.find((s) => s.userId === userId)!;
    expect(Math.max(...totalSeries.values)).toBe(2);
    expect(Math.max(...easySeries.values)).toBe(1);
  });

  it('only lets the owner edit or delete their own problem entry', async () => {
    const ownerId = await makeUser('problem owner');
    const categoryId = await leetcodeCategoryId();
    await joinCategory(db, ownerId, categoryId);
    const [entry] = await createLeetcodeEntries(db, ownerId, categoryId, {
      activityDate: '2026-08-01',
      problems: [{ difficulty: 'easy', problemNumber: 1, problemName: 'two sum' }],
    });

    const otherId = await makeUser('nosy coder');
    await joinCategory(db, otherId, categoryId);

    await expect(
      updateLeetcodeEntry(db, otherId, categoryId, entry!.id, { problemName: 'hacked' }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(deleteLeetcodeEntry(db, otherId, categoryId, entry!.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );

    const updated = await updateLeetcodeEntry(db, ownerId, categoryId, entry!.id, {
      difficulty: 'medium',
    });
    expect(updated.difficulty).toBe('medium');
  });
});
