import { serve } from '@hono/node-server';
import { createApp } from './app.ts';

const port = Number(process.env.TK_PORT || process.env.PORT || 3000);

const server = serve({
  fetch: createApp().fetch,
  port,
});

console.log(`tk API server listening on http://localhost:${port}`);

process.on('SIGINT', () => {
  server.close();
  process.exit(0);
});

process.on('SIGTERM', () => {
  server.close((err) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    process.exit(0);
  });
});
