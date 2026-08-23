import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import {
  createCategory,
  getCategoryById,
  joinCategory,
  leaveCategory,
  listExploreCategories,
  listMyCategories,
  type Category,
  type CategoryDetail,
  type ExploreCategory,
} from '../domain/categories.js';

function serializeCategory(category: Category) {
  return {
    id: category.id,
    key: category.key,
    type: category.type,
    name: category.name,
    visibility: category.visibility,
    inputType: category.inputType,
    unit: category.unit,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

function serializeExploreCategory(category: ExploreCategory) {
  return {
    ...serializeCategory(category),
    joined: category.joined,
    memberCount: category.memberCount,
  };
}

function serializeCategoryDetail(category: CategoryDetail) {
  return {
    ...serializeCategory(category),
    joined: category.joined,
    memberCount: category.memberCount,
  };
}

const nameField = z.string().trim().min(1).max(50);
const unitField = z.string().trim().min(1).max(20);

const createCategorySchema = z.discriminatedUnion('inputType', [
  z.object({
    name: nameField,
    visibility: z.enum(['global', 'private']),
    inputType: z.literal('number'),
    unit: unitField,
  }),
  z.object({
    name: nameField,
    visibility: z.enum(['global', 'private']),
    inputType: z.literal('duration'),
    unit: unitField,
  }),
  z.object({
    name: nameField,
    visibility: z.enum(['global', 'private']),
    inputType: z.literal('time'),
  }),
  z.object({
    name: nameField,
    visibility: z.enum(['global', 'private']),
    inputType: z.literal('boolean'),
  }),
]);

const categoryIdParamsSchema = z.object({ id: z.string().uuid() });

export function categoryRoutes(app: FastifyInstance, db: Kysely<Database>): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const gate = [app.authenticate, app.requireActivated];

  typedApp.get('/explore', { preHandler: gate }, async (request) => {
    const categories = await listExploreCategories(db, request.authContext!.user.id);
    return { categories: categories.map(serializeExploreCategory) };
  });

  typedApp.get('/categories', { preHandler: gate }, async (request) => {
    const categories = await listMyCategories(db, request.authContext!.user.id);
    return { categories: categories.map(serializeCategory) };
  });

  typedApp.post(
    '/categories',
    { preHandler: gate, schema: { body: createCategorySchema } },
    async (request, reply) => {
      const body = request.body;
      const category = await createCategory(db, request.authContext!.user.id, {
        name: body.name,
        visibility: body.visibility,
        inputType: body.inputType,
        unit: 'unit' in body ? body.unit : null,
      });
      reply.status(201);
      return { category: serializeCategory(category) };
    },
  );

  typedApp.get(
    '/categories/:id',
    { preHandler: gate, schema: { params: categoryIdParamsSchema } },
    async (request) => {
      const category = await getCategoryById(db, request.authContext!.user.id, request.params.id);
      return { category: serializeCategoryDetail(category) };
    },
  );

  typedApp.post(
    '/categories/:id/membership',
    { preHandler: gate, schema: { params: categoryIdParamsSchema } },
    async (request, reply) => {
      await joinCategory(db, request.authContext!.user.id, request.params.id);
      reply.status(204);
    },
  );

  typedApp.delete(
    '/categories/:id/membership',
    { preHandler: gate, schema: { params: categoryIdParamsSchema } },
    async (request, reply) => {
      await leaveCategory(db, request.authContext!.user.id, request.params.id);
      reply.status(204);
    },
  );
}
