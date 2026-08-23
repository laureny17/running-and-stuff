import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Kysely } from 'kysely';
import { env } from './env.js';
import { createDb } from './db/client.js';
import type { Database } from './db/schema.js';
import { createSupabaseServerClient } from './lib/supabase.js';
import { fetchProfileById } from './domain/profiles.js';
import type { VerifyToken } from './domain/auth.js';
import { registerAuthPlugin } from './plugins/auth.js';
import { healthRoutes } from './routes/health.js';
import { profileRoutes } from './routes/profile.js';
import { categoryRoutes } from './routes/categories.js';
import { entryRoutes } from './routes/entries.js';
import { runningRoutes } from './routes/running.js';
import { leetcodeRoutes } from './routes/leetcode.js';
import { dashboardRoutes } from './routes/dashboard.js';
import { genericMetricsRoutes } from './routes/genericMetrics.js';

export interface BuildAppOptions {
  db?: Kysely<Database>;
  verifyToken?: VerifyToken;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: {
      level: env.NODE_ENV === 'test' ? 'silent' : 'info',
    },
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // fastify's default json parser throws FST_ERR_CTP_EMPTY_JSON_BODY for a request that
  // declares content-type: application/json but sends no body - a real, if arguably
  // over-strict, client mistake (ours included: join/leave/delete-entry sent that header
  // unconditionally). Treat an empty body as "no body" instead of a parse error, for any
  // client that makes the same mistake.
  app.addContentTypeParser(
    'application/json',
    { parseAs: 'string' },
    (_request, body: string, done) => {
      if (body.length === 0) {
        done(null, undefined);
        return;
      }
      try {
        done(null, JSON.parse(body));
      } catch (error) {
        done(error as Error, undefined);
      }
    },
  );

  app.register(cors, {
    origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
  });

  app.register(rateLimit, {
    global: true,
    max: 200,
    timeWindow: '1 minute',
  });

  app.setErrorHandler((error: FastifyError, _request, reply) => {
    if (error.validation) {
      reply.status(400).send({ error: 'invalid request', details: error.message });
      return;
    }

    const statusCode = error.statusCode ?? 500;
    if (statusCode >= 500) {
      app.log.error(error);
      reply.status(500).send({ error: 'internal server error' });
      return;
    }

    reply.status(statusCode).send({ error: error.message });
  });

  const db = options.db ?? createDb();
  const verifyToken: VerifyToken = options.verifyToken ?? createDefaultVerifyToken();

  registerAuthPlugin(app, {
    verifyToken,
    fetchProfile: (userId) => fetchProfileById(db, userId),
  });

  app.register(healthRoutes);
  profileRoutes(app, db);
  categoryRoutes(app, db);
  entryRoutes(app, db);
  runningRoutes(app, db);
  leetcodeRoutes(app, db);
  dashboardRoutes(app, db);
  genericMetricsRoutes(app, db);

  return app;
}

function createDefaultVerifyToken(): VerifyToken {
  const supabase = createSupabaseServerClient();
  return async (token) => {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      return null;
    }
    return { id: data.user.id, email: data.user.email ?? null };
  };
}
