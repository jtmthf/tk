import { Hono } from 'hono';
import {
  addLogEntry,
  blockTask,
  cancelTask,
  completeTask,
  createTask,
  deleteTask,
  editTask,
  filterTasks,
  flatten,
  load,
  markForReview,
  requireTask,
  save,
  searchTasks,
  sortTasks,
  startTask,
  unblockTask,
} from '@tk/core';
import type { Env } from '../middleware.ts';

export function registerTaskRoutes(app: Hono<Env>): void {
  app.get('/tasks', (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    let tasks = flatten(file.tasks);

    const status = c.req.query('status');
    const tag = c.req.query('tag');
    const priority = c.req.query('priority');
    const assignee = c.req.query('assignee');
    const dueBefore = c.req.query('dueBefore');
    const dueAfter = c.req.query('dueAfter');
    const sortBy = c.req.query('sort');
    const q = c.req.query('q');

    if (q) {
      tasks = searchTasks(tasks, q);
    } else if (status || tag || priority || assignee || dueBefore || dueAfter) {
      tasks = filterTasks(tasks, {
        ...(status ? { status: status as any } : {}),
        ...(tag ? { tag } : {}),
        ...(priority ? { priority: priority as any } : {}),
        ...(assignee ? { assignee } : {}),
        ...(dueBefore ? { dueBefore } : {}),
        ...(dueAfter ? { dueAfter } : {}),
      } as Parameters<typeof filterTasks>[1]);
    }

    if (sortBy === 'priority' || sortBy === 'due') {
      tasks = sortTasks(tasks, sortBy);
    }

    return c.json(tasks);
  });

  app.post('/tasks', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'BadRequest', message: 'Invalid JSON body' }, 400);
    }

    if (!body.title || typeof body.title !== 'string') {
      return c.json({ error: 'BadRequest', message: 'title is required' }, 400);
    }

    const opts: Parameters<typeof createTask>[2] = {};
    if (typeof body.parent === 'string') opts.parent = body.parent;
    if (Array.isArray(body.deps)) opts.deps = body.deps as string[];
    if (Array.isArray(body.tags)) opts.tags = body.tags as string[];
    if (typeof body.priority === 'string') opts.priority = body.priority as 'high' | 'medium' | 'low';
    if (typeof body.due === 'string') opts.due = body.due;
    if (typeof body.assignee === 'string') opts.assignee = body.assignee;

    const task = createTask(file, body.title, opts);
    save(filePath, file);
    return c.json(task, 201);
  });

  app.get('/tasks/:id', (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    const task = requireTask(file, id);
    return c.json(task);
  });

  app.patch('/tasks/:id', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'BadRequest', message: 'Invalid JSON body' }, 400);
    }

    const changes: Parameters<typeof editTask>[2] = {};
    if (typeof body.title === 'string') changes.title = body.title;
    if (Array.isArray(body.deps)) changes.deps = body.deps as string[];
    if (Array.isArray(body.addDeps)) changes.addDeps = body.addDeps as string[];
    if (Array.isArray(body.removeDeps)) changes.removeDeps = body.removeDeps as string[];
    if (Array.isArray(body.tags)) changes.tags = body.tags as string[];
    if (Array.isArray(body.addTags)) changes.addTags = body.addTags as string[];
    if (Array.isArray(body.removeTags)) changes.removeTags = body.removeTags as string[];
    if (body.priority === null) changes.priority = null;
    else if (typeof body.priority === 'string') changes.priority = body.priority as 'high' | 'medium' | 'low';
    if (body.due === null) changes.due = null;
    else if (typeof body.due === 'string') changes.due = body.due;
    if (body.assignee === null) changes.assignee = null;
    else if (typeof body.assignee === 'string') changes.assignee = body.assignee;

    const task = editTask(file, id, changes);
    save(filePath, file);
    return c.json(task);
  });

  app.delete('/tasks/:id', (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    const keepSubtasks = c.req.query('keepSubtasks') === 'true';
    const force = c.req.query('force') === 'true';

    const task = deleteTask(file, id, { keepSubtasks, force });
    save(filePath, file);
    return c.json(task);
  });

  app.post('/tasks/:id/start', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));

    const opts: Parameters<typeof startTask>[2] = {};
    if (typeof body.message === 'string') opts.message = body.message;
    if (typeof body.date === 'string') opts.date = body.date;

    const task = startTask(file, id, opts);
    save(filePath, file);
    return c.json(task);
  });

  app.post('/tasks/:id/done', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));

    const opts: Parameters<typeof completeTask>[2] = {};
    if (typeof body.message === 'string') opts.message = body.message;
    if (typeof body.date === 'string') opts.date = body.date;

    const task = completeTask(file, id, opts);
    save(filePath, file);
    return c.json(task);
  });

  app.post('/tasks/:id/block', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'BadRequest', message: 'Invalid JSON body' }, 400);
    }

    if (!body.reason || typeof body.reason !== 'string') {
      return c.json({ error: 'BadRequest', message: 'reason is required' }, 400);
    }

    const opts: { date?: string } = {};
    if (typeof body.date === 'string') opts.date = body.date;

    const task = blockTask(file, id, body.reason, opts);
    save(filePath, file);
    return c.json(task);
  });

  app.post('/tasks/:id/unblock', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));

    const opts: Parameters<typeof unblockTask>[2] = {};
    if (typeof body.message === 'string') opts.message = body.message;
    if (typeof body.date === 'string') opts.date = body.date;

    const task = unblockTask(file, id, opts);
    save(filePath, file);
    return c.json(task);
  });

  app.post('/tasks/:id/cancel', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));

    const reason = typeof body.reason === 'string' ? body.reason : undefined;
    const opts: { date?: string } = {};
    if (typeof body.date === 'string') opts.date = body.date;

    const task = cancelTask(file, id, reason, opts);
    save(filePath, file);
    return c.json(task);
  });

  app.post('/tasks/:id/review', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));

    const opts: Parameters<typeof markForReview>[2] = {};
    if (typeof body.message === 'string') opts.message = body.message;
    if (typeof body.date === 'string') opts.date = body.date;

    const task = markForReview(file, id, opts);
    save(filePath, file);
    return c.json(task);
  });

  app.post('/tasks/:id/log', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'BadRequest', message: 'Invalid JSON body' }, 400);
    }

    if (!body.message || typeof body.message !== 'string') {
      return c.json({ error: 'BadRequest', message: 'message is required' }, 400);
    }

    const date = typeof body.date === 'string' ? body.date : undefined;
    const entry = addLogEntry(file, id, body.message, date);
    save(filePath, file);
    return c.json(entry, 201);
  });
}
