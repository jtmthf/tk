import { Hono } from 'hono';
import { setupMiddleware, setupErrorHandler } from './middleware.ts';
import { registerTaskRoutes } from './routes/tasks.ts';
import { registerBulkRoutes } from './routes/bulk.ts';
import { registerQueryRoutes } from './routes/queries.ts';
import { registerIORoutes } from './routes/io.ts';
import type { Env } from './middleware.ts';

export function createApp(): Hono<Env> {
  const app = new Hono<Env>();

  setupMiddleware(app);
  registerTaskRoutes(app);
  registerBulkRoutes(app);
  registerQueryRoutes(app);
  registerIORoutes(app);
  setupErrorHandler(app);

  app.get('/health', (c) => c.json({ status: 'ok' }));

  return app;
}
