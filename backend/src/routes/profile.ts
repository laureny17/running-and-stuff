import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import { fetchProfileById, updateDisplayName, type Profile } from '../domain/profiles.js';

function serializeProfile(profile: Profile) {
  return {
    id: profile.id,
    displayName: profile.displayName,
    activated: profile.activated,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(20),
});

export function profileRoutes(app: FastifyInstance, db: Kysely<Database>): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // authenticate only, not requireActivated - an inactive user still needs to see their own
  // profile so the frontend can show the "awaiting activation" state.
  typedApp.get('/profile', { preHandler: app.authenticate }, async (request, reply) => {
    const profile = await fetchProfileById(db, request.authContext!.user.id);
    if (!profile) {
      reply.status(403).send({ error: 'profile not found' });
      return;
    }
    return { profile: serializeProfile(profile) };
  });

  typedApp.patch(
    '/profile',
    { preHandler: app.authenticate, schema: { body: updateProfileSchema } },
    async (request) => {
      const profile = await updateDisplayName(
        db,
        request.authContext!.user.id,
        request.body.displayName,
      );
      return { profile: serializeProfile(profile) };
    },
  );
}
