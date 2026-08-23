import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  authenticateRequest,
  isActivated,
  type AuthContext,
  type FetchProfile,
  type VerifyToken,
} from '../domain/auth.js';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireActivated: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    authContext?: AuthContext;
  }
}

export interface AuthPluginDeps {
  verifyToken: VerifyToken;
  fetchProfile: FetchProfile;
}

/**
 * Registers `app.authenticate` and `app.requireActivated` as preHandlers. Not wrapped with
 * app.register() on purpose - these decorators need to live on the top-level instance that
 * route files receive, not an encapsulated child context.
 */
export function registerAuthPlugin(app: FastifyInstance, deps: AuthPluginDeps): void {
  app.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    const context = await authenticateRequest(
      request.headers.authorization,
      deps.verifyToken,
      deps.fetchProfile,
    );

    if (!context) {
      reply.status(401).send({ error: 'unauthenticated' });
      return;
    }

    request.authContext = context;
  });

  app.decorate('requireActivated', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authContext || !isActivated(request.authContext)) {
      reply.status(403).send({ error: 'account not activated' });
      return;
    }
  });
}
