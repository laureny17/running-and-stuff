import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import { activityDateSchema } from '../lib/activityDate.js';
import {
  createRunningEntry,
  deleteRunningEntry,
  getRunningGraphData,
  getRunningRankings,
  getRunningStatsForUser,
  listRunningActivity,
  updateRunningEntry,
  type RunningEntry,
} from '../domain/running.js';

function serializeEntry(entry: RunningEntry) {
  return {
    id: entry.id,
    categoryId: entry.categoryId,
    userId: entry.userId,
    displayName: entry.displayName,
    activityDate: entry.activityDate,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
    distanceMiles: entry.distanceMiles,
  };
}

const categoryIdParamsSchema = z.object({ id: z.string().uuid() });
const entryParamsSchema = z.object({ id: z.string().uuid(), entryId: z.string().uuid() });

const distanceMilesSchema = z.number().positive().max(9999.99);

const createEntrySchema = z.object({
  activityDate: activityDateSchema,
  distanceMiles: distanceMilesSchema,
});

const updateEntrySchema = z
  .object({
    activityDate: activityDateSchema.optional(),
    distanceMiles: distanceMilesSchema.optional(),
  })
  .refine((body) => body.activityDate !== undefined || body.distanceMiles !== undefined, {
    message: 'no changes provided',
  });

const rankingsQuerySchema = z.object({
  metric: z.enum(['runs', 'miles']).default('runs'),
});

const graphQuerySchema = z.object({
  metric: z.enum(['runs', 'miles']).default('runs'),
  view: z.enum(['daily', 'cumulative']).default('daily'),
  range: z.enum(['7d', '30d', '90d', 'all']).default('30d'),
});

export function runningRoutes(app: FastifyInstance, db: Kysely<Database>): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const gate = [app.authenticate, app.requireActivated];

  typedApp.get(
    '/categories/:id/running-entries',
    { preHandler: gate, schema: { params: categoryIdParamsSchema } },
    async (request) => {
      const entries = await listRunningActivity(
        db,
        request.authContext!.user.id,
        request.params.id,
      );
      return { entries: entries.map(serializeEntry) };
    },
  );

  typedApp.post(
    '/categories/:id/running-entries',
    { preHandler: gate, schema: { params: categoryIdParamsSchema, body: createEntrySchema } },
    async (request, reply) => {
      const entry = await createRunningEntry(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.body,
      );
      reply.status(201);
      return { entry: serializeEntry(entry) };
    },
  );

  typedApp.patch(
    '/categories/:id/running-entries/:entryId',
    { preHandler: gate, schema: { params: entryParamsSchema, body: updateEntrySchema } },
    async (request) => {
      const entry = await updateRunningEntry(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.params.entryId,
        request.body,
      );
      return { entry: serializeEntry(entry) };
    },
  );

  typedApp.delete(
    '/categories/:id/running-entries/:entryId',
    { preHandler: gate, schema: { params: entryParamsSchema } },
    async (request, reply) => {
      await deleteRunningEntry(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.params.entryId,
      );
      reply.status(204);
    },
  );

  typedApp.get(
    '/categories/:id/running/rankings',
    {
      preHandler: gate,
      schema: { params: categoryIdParamsSchema, querystring: rankingsQuerySchema },
    },
    async (request) => {
      const rankings = await getRunningRankings(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.query.metric,
      );
      return { rankings };
    },
  );

  typedApp.get(
    '/categories/:id/running/stats',
    { preHandler: gate, schema: { params: categoryIdParamsSchema } },
    async (request) => {
      const stats = await getRunningStatsForUser(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.authContext!.user.id,
      );
      return { stats };
    },
  );

  typedApp.get(
    '/categories/:id/running/graph',
    { preHandler: gate, schema: { params: categoryIdParamsSchema, querystring: graphQuerySchema } },
    async (request) => {
      const graph = await getRunningGraphData(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.query,
      );
      return graph;
    },
  );
}
