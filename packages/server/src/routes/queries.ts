import { Hono } from 'hono';
import {
  computePlan,
  findDependents,
  flatten,
  getNextActionable,
  load,
  requireTask,
  toDOT,
  toMermaid,
  transitiveDeps,
} from '@tk/core';
import type { Env } from '../middleware.ts';

export function registerQueryRoutes(app: Hono<Env>): void {
  app.get('/next', (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const task = getNextActionable(file);
    return c.json(task ?? null);
  });

  app.get('/plan', (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const tasks = flatten(file.tasks);
    const targetId = c.req.query('id') || undefined;
    const plan = computePlan(tasks, targetId);
    return c.json(plan);
  });

  app.get('/deps/:id', (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const id = c.req.param('id');
    const tasks = flatten(file.tasks);
    const task = requireTask(file, id);
    const deps = transitiveDeps(tasks, id);
    const dependents = findDependents(file, id);
    return c.json({
      task,
      transitiveDeps: [...deps],
      dependents,
    });
  });

  app.get('/tree', (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const rootId = c.req.query('id');

    if (rootId) {
      const root = requireTask(file, rootId);
      return c.json([root]);
    }

    return c.json(file.tasks);
  });

  app.get('/graph', (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const tasks = flatten(file.tasks);
    const targetId = c.req.query('id') || undefined;
    const format = c.req.query('format') || 'mermaid';

    const reachable = targetId ? transitiveDeps(tasks, targetId) : null;
    const graphTasks = targetId ? tasks.filter((t) => reachable!.has(t.id)) : tasks;

    const plan = computePlan(graphTasks, targetId);
    const accept = c.req.header('Accept') || '';
    const wantText = accept.includes('text/plain');

    if (format === 'dot') {
      const dot = toDOT(graphTasks, plan.criticalPath, targetId);
      if (wantText) {
        c.header('Content-Type', 'text/plain');
        return c.body(dot);
      }
      return c.json({ format: 'dot', graph: dot });
    }

    const mermaid = toMermaid(graphTasks, plan.criticalPath, targetId);
    if (wantText) {
      c.header('Content-Type', 'text/plain');
      return c.body(mermaid);
    }
    return c.json({ format: 'mermaid', graph: mermaid });
  });
}
