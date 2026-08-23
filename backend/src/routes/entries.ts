import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import { activityDateSchema } from '../lib/activityDate.js';
import { assertCategoryReadableBy } from '../domain/categories.js';
import {
  createGenericEntry,
  deleteGenericEntry,
  listGenericEntries,
  updateGenericEntry,
  type GenericEntry,
} from '../domain/genericEntries.js';

function serializeGenericEntry(entry: GenericEntry) {
  return {
    id: entry.id,
    categoryId: entry.categoryId,
    userId: entry.userId,
    displayName: entry.displayName,
    activityDate: entry.activityDate,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
    value: entry.value,
  };
}

const categoryIdParamsSchema = z.object({ id: z.string().uuid() });
const entryParamsSchema = z.object({ id: z.string().uuid(), entryId: z.string().uuid() });

const valueSchema = z.union([z.number(), z.string(), z.boolean()]);

const createEntrySchema = z.object({
  activityDate: activityDateSchema,
  value: valueSchema,
});

const updateEntrySchema = z
  .object({
    activityDate: activityDateSchema.optional(),
    value: valueSchema.optional(),
  })
  .refine((body) => body.activityDate !== undefined || body.value !== undefined, {
    message: 'no changes provided',
  });

export function entryRoutes(app: FastifyInstance, db: Kysely<Database>): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const gate = [app.authenticate, app.requireActivated];

  // only generic categories are handled here today - running/leetcode get their own branches
  // (or their own domain modules dispatched from here) once those PRs land.
  typedApp.get(
    '/categories/:id/entries',
    { preHandler: gate, schema: { params: categoryIdParamsSchema } },
    async (request) => {
      await assertCategoryReadableBy(db, request.authContext!.user.id, request.params.id);
      const entries = await listGenericEntries(db, request.authContext!.user.id, request.params.id);
      return { entries: entries.map(serializeGenericEntry) };
    },
  );

  typedApp.post(
    '/categories/:id/entries',
    { preHandler: gate, schema: { params: categoryIdParamsSchema, body: createEntrySchema } },
    async (request, reply) => {
      const entry = await createGenericEntry(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.body,
      );
      reply.status(201);
      return { entry: serializeGenericEntry(entry) };
    },
  );

  typedApp.patch(
    '/categories/:id/entries/:entryId',
    { preHandler: gate, schema: { params: entryParamsSchema, body: updateEntrySchema } },
    async (request) => {
      const entry = await updateGenericEntry(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.params.entryId,
        request.body,
      );
      return { entry: serializeGenericEntry(entry) };
    },
  );

  typedApp.delete(
    '/categories/:id/entries/:entryId',
    { preHandler: gate, schema: { params: entryParamsSchema } },
    async (request, reply) => {
      await deleteGenericEntry(
        db,
        request.authContext!.user.id,
        request.params.id,
        request.params.entryId,
      );
      reply.status(204);
    },
  );
}
