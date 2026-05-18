import { Hono } from 'hono';
import { bulkUpdateTasks, load, save } from '@tk/core';
import type { Env } from '../middleware.ts';

export function registerBulkRoutes(app: Hono<Env>): void {
  app.post('/bulk', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'BadRequest', message: 'Invalid JSON body' }, 400);
    }

    if (!body.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
      return c.json({ error: 'BadRequest', message: 'ids array is required' }, 400);
    }

    const opts: Parameters<typeof bulkUpdateTasks>[1] = {
      ids: body.ids as string[],
    };
    if (typeof body.status === 'string') opts.status = body.status as any;
    if (body.unblock === true) opts.unblock = true;
    if (typeof body.reason === 'string') opts.reason = body.reason;
    if (typeof body.message === 'string') opts.message = body.message;
    if (typeof body.title === 'string') opts.title = body.title;
    if (Array.isArray(body.addDeps)) opts.addDeps = body.addDeps as string[];
    if (Array.isArray(body.removeDeps)) opts.removeDeps = body.removeDeps as string[];
    if (Array.isArray(body.addTags)) opts.addTags = body.addTags as string[];
    if (Array.isArray(body.removeTags)) opts.removeTags = body.removeTags as string[];
    if (body.priority === null) opts.priority = null;
    else if (typeof body.priority === 'string') opts.priority = body.priority as 'high' | 'medium' | 'low';
    if (body.due === null) opts.due = null;
    else if (typeof body.due === 'string') opts.due = body.due;
    if (body.assignee === null) opts.assignee = null;
    else if (typeof body.assignee === 'string') opts.assignee = body.assignee;
    if (typeof body.logMessage === 'string') opts.logMessage = body.logMessage;

    const tasks = bulkUpdateTasks(file, opts);
    save(filePath, file);
    return c.json(tasks);
  });
}
