import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import {
  getGenericGraphData,
  getGenericRankings,
  getGenericStatsForUser,
} from '../domain/genericMetrics.js';

const categoryIdParamsSchema = z.object({ id: z.string().uuid() });
const graphQuerySchema = z.object({
  view: z.enum(['daily', 'cumulative']).default('daily'),
  range: z.enum(['7d', '30d', '90d', 'all']).default('30d'),
});

export function genericMetricsRoutes(app: FastifyInstance, db: Kysely<Database>): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const gate = [app.authenticate, app.requireActivated];

  typedApp.get(
    '/categories/:id/generic/stats',
    { preHandler: gate, schema: { params: categoryIdParamsSchema } },
    async (request) => {
      const stats = await getGenericStatsForUser(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.authContext!.user.id,
      );
      return { stats };
    },
  );

  typedApp.get(
    '/categories/:id/generic/rankings',
    { preHandler: gate, schema: { params: categoryIdParamsSchema } },
    async (request) => {
      const rankings = await getGenericRankings(
        db,
        request.authContext!.user.id,
        request.params.id,
      );
      return { rankings };
    },
  );

  typedApp.get(
    '/categories/:id/generic/graph',
    { preHandler: gate, schema: { params: categoryIdParamsSchema, querystring: graphQuerySchema } },
    async (request) => {
      const graph = await getGenericGraphData(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.query,
      );
      return { graph };
    },
  );
}
