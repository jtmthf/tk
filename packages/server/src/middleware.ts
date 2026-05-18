import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { TaskNotFoundError, ParseError } from '@tk/core';

export type Env = {
  Variables: {
    tkFile: string;
  };
};

export function setupMiddleware(app: Hono<Env>): void {
  app.use('*', cors());
  app.use('*', async (c, next) => {
    c.set('tkFile', process.env.TK_FILE || 'tasks.tk');
    await next();
  });
}

export function setupErrorHandler(app: Hono<Env>): void {
  app.onError((err, c) => {
    if (err instanceof TaskNotFoundError) {
      return c.json(
        {
          error: 'TaskNotFound',
          message: `Task ${err.id} not found. Did you mean: ${err.availableIds.join(', ')}?`,
          availableIds: err.availableIds,
        },
        404,
      );
    }
    if (err instanceof ParseError) {
      return c.json(
        {
          error: 'ParseError',
          message: err.message,
        },
        500,
      );
    }
    if (err instanceof SyntaxError && err.message.includes('JSON')) {
      return c.json(
        {
          error: 'BadRequest',
          message: 'Invalid JSON body',
        },
        400,
      );
    }
    console.error(err);
    return c.json(
      {
        error: 'InternalError',
        message: err.message || 'An unexpected error occurred',
      },
      500,
    );
  });
}
