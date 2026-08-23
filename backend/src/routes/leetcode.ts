import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import { activityDateSchema } from '../lib/activityDate.js';
import {
  createLeetcodeEntries,
  deleteLeetcodeEntry,
  getLeetcodeGraphData,
  getLeetcodeRankings,
  getLeetcodeStatsForUser,
  listLeetcodeActivity,
  updateLeetcodeEntry,
  type LeetcodeEntry,
} from '../domain/leetcode.js';

function serializeEntry(entry: LeetcodeEntry) {
  return {
    id: entry.id,
    categoryId: entry.categoryId,
    userId: entry.userId,
    displayName: entry.displayName,
    activityDate: entry.activityDate,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
    difficulty: entry.difficulty,
    problemNumber: entry.problemNumber,
    problemName: entry.problemName,
    isDuplicate: entry.isDuplicate,
  };
}

const categoryIdParamsSchema = z.object({ id: z.string().uuid() });
const entryParamsSchema = z.object({ id: z.string().uuid(), entryId: z.string().uuid() });

const difficultySchema = z.enum(['easy', 'medium', 'hard']);
const problemNameSchema = z.string().trim().min(1).max(200);
const problemNumberSchema = z.number().int().positive();

const problemSchema = z.object({
  difficulty: difficultySchema,
  problemNumber: problemNumberSchema,
  problemName: problemNameSchema,
});

const createEntriesSchema = z.object({
  activityDate: activityDateSchema,
  problems: z.array(problemSchema).min(1).max(50),
});

const updateEntrySchema = z
  .object({
    activityDate: activityDateSchema.optional(),
    difficulty: difficultySchema.optional(),
    problemNumber: problemNumberSchema.optional(),
    problemName: problemNameSchema.optional(),
  })
  .refine((body) => Object.values(body).some((v) => v !== undefined), {
    message: 'no changes provided',
  });

const rankingMetricSchema = z.enum(['total', 'easy', 'medium', 'hard']);
const rankingsQuerySchema = z.object({ metric: rankingMetricSchema.default('total') });
const graphQuerySchema = z.object({
  metric: rankingMetricSchema.default('total'),
  view: z.enum(['daily', 'cumulative']).default('daily'),
  range: z.enum(['7d', '30d', '90d', 'all']).default('30d'),
});

export function leetcodeRoutes(app: FastifyInstance, db: Kysely<Database>): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const gate = [app.authenticate, app.requireActivated];

  typedApp.get(
    '/categories/:id/leetcode-entries',
    { preHandler: gate, schema: { params: categoryIdParamsSchema } },
    async (request) => {
      const entries = await listLeetcodeActivity(
        db,
        request.authContext!.user.id,
        request.params.id,
      );
      return { entries: entries.map(serializeEntry) };
    },
  );

  typedApp.post(
    '/categories/:id/leetcode-entries',
    { preHandler: gate, schema: { params: categoryIdParamsSchema, body: createEntriesSchema } },
    async (request, reply) => {
      const entries = await createLeetcodeEntries(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.body,
      );
      reply.status(201);
      return { entries: entries.map(serializeEntry) };
    },
  );

  typedApp.patch(
    '/categories/:id/leetcode-entries/:entryId',
    { preHandler: gate, schema: { params: entryParamsSchema, body: updateEntrySchema } },
    async (request) => {
      const entry = await updateLeetcodeEntry(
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
    '/categories/:id/leetcode-entries/:entryId',
    { preHandler: gate, schema: { params: entryParamsSchema } },
    async (request, reply) => {
      await deleteLeetcodeEntry(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.params.entryId,
      );
      reply.status(204);
    },
  );

  typedApp.get(
    '/categories/:id/leetcode/rankings',
    {
      preHandler: gate,
      schema: { params: categoryIdParamsSchema, querystring: rankingsQuerySchema },
    },
    async (request) => {
      const rankings = await getLeetcodeRankings(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.query.metric,
      );
      return { rankings };
    },
  );

  typedApp.get(
    '/categories/:id/leetcode/stats',
    { preHandler: gate, schema: { params: categoryIdParamsSchema } },
    async (request) => {
      const stats = await getLeetcodeStatsForUser(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.authContext!.user.id,
      );
      return { stats };
    },
  );

  typedApp.get(
    '/categories/:id/leetcode/graph',
    { preHandler: gate, schema: { params: categoryIdParamsSchema, querystring: graphQuerySchema } },
    async (request) => {
      const graph = await getLeetcodeGraphData(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.query,
      );
      return graph;
    },
  );
}
