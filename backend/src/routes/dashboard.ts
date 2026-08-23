import type { FastifyInstance } from 'fastify';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import { getRecentActivity, type DashboardActivityItem } from '../domain/dashboard.js';

function serialize(item: DashboardActivityItem) {
  return {
    id: item.id,
    categoryId: item.categoryId,
    categoryName: item.categoryName,
    categoryKey: item.categoryKey,
    userId: item.userId,
    displayName: item.displayName,
    activityDate: item.activityDate,
    createdAt: item.createdAt.toISOString(),
    summary: item.summary,
  };
}

export function dashboardRoutes(app: FastifyInstance, db: Kysely<Database>): void {
  app.get(
    '/dashboard/activity',
    { preHandler: [app.authenticate, app.requireActivated] },
    async (request) => {
      const activity = await getRecentActivity(db, request.authContext!.user.id);
      return { activity: activity.map(serialize) };
    },
  );
}
