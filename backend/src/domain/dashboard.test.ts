import { afterAll, afterEach, describe, expect, it } from 'vitest';
import {
  activateTestUser,
  createTestDb,
  createTestUser,
  deleteTestUser,
  isTestDbAvailable,
} from '../test/testDb.js';
import { createCategory, joinCategory } from './categories.js';
import { createRunningEntry } from './running.js';
import { createLeetcodeEntries } from './leetcode.js';
import { createGenericEntry } from './genericEntries.js';
import { getRecentActivity } from './dashboard.js';

const db = createTestDb();
const available = await isTestDbAvailable(db);

if (!available) {
  console.warn(
    'skipping dashboard domain integration tests: no migrated test database reachable ' +
      '(run `docker compose up -d && npm run migrate` to enable them)',
  );
}

describe.runIf(available)('dashboard domain', () => {
  const userIds: string[] = [];

  async function makeUser(name: string) {
    const id = await createTestUser(db, name);
    await activateTestUser(db, id);
    userIds.push(id);
    return id;
  }

  async function categoryIdByKey(key: string): Promise<string> {
    const row = await db
      .selectFrom('categories')
      .select('id')
      .where('key', '=', key)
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

  it('merges running, leetcode, and generic activity into one feed, newest first', async () => {
    const userId = await makeUser('dashboard user');
    const runningId = await categoryIdByKey('running');
    const leetcodeId = await categoryIdByKey('leetcode');
    await joinCategory(db, userId, runningId);
    await joinCategory(db, userId, leetcodeId);
    const water = await createCategory(db, userId, {
      name: 'water',
      visibility: 'private',
      inputType: 'number',
      unit: 'bottles',
    });

    await createRunningEntry(db, userId, runningId, {
      activityDate: '2026-08-20',
      distanceMiles: 3,
    });
    await createLeetcodeEntries(db, userId, leetcodeId, {
      activityDate: '2026-08-21',
      problems: [{ difficulty: 'easy', problemNumber: 1, problemName: 'two sum' }],
    });
    await createGenericEntry(db, userId, water.id, { activityDate: '2026-08-22', value: 3 });

    const activity = await getRecentActivity(db, userId);
    expect(activity).toHaveLength(3);
    expect(activity.map((a) => a.activityDate)).toEqual(['2026-08-22', '2026-08-21', '2026-08-20']);
    expect(activity[0]!.summary).toBe('3 bottles');
    expect(activity[1]!.summary).toBe('easy · #1 · two sum');
    expect(activity[2]!.summary).toBe('3 miles');
  });

  it('only includes categories the user actually has access to', async () => {
    const userId = await makeUser('limited user');
    const otherId = await makeUser('other user');
    const runningId = await categoryIdByKey('running');
    await joinCategory(db, otherId, runningId);
    await createRunningEntry(db, otherId, runningId, {
      activityDate: '2026-08-20',
      distanceMiles: 5,
    });

    // userId never joined running, and has no private categories
    const activity = await getRecentActivity(db, userId);
    expect(activity).toHaveLength(0);
  });

  it('excludes an inactive user activity from the feed', async () => {
    const userId = await makeUser('feed viewer');
    const runningId = await categoryIdByKey('running');
    await joinCategory(db, userId, runningId);
    await createRunningEntry(db, userId, runningId, {
      activityDate: '2026-08-20',
      distanceMiles: 2,
    });

    const inactiveId = await createTestUser(db, 'inactive feeder');
    userIds.push(inactiveId);
    await joinCategory(db, inactiveId, runningId);
    await createRunningEntry(db, inactiveId, runningId, {
      activityDate: '2026-08-20',
      distanceMiles: 99,
    });

    const activity = await getRecentActivity(db, userId);
    expect(activity.every((a) => a.displayName !== 'inactive feeder')).toBe(true);
  });

  it('orders same-date entries by creation time, newest first', async () => {
    const userId = await makeUser('same day user');
    const runningId = await categoryIdByKey('running');
    await joinCategory(db, userId, runningId);

    await createRunningEntry(db, userId, runningId, {
      activityDate: '2026-08-20',
      distanceMiles: 1,
    });
    await createRunningEntry(db, userId, runningId, {
      activityDate: '2026-08-20',
      distanceMiles: 2,
    });

    const activity = await getRecentActivity(db, userId);
    expect(activity).toHaveLength(2);
    expect(activity[0]!.summary).toBe('2 miles');
    expect(activity[1]!.summary).toBe('1 miles');
  });
});
