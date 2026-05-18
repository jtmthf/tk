import { Hono } from 'hono';
import {
  filterTasks,
  flatten,
  load,
  exportToCSV,
  exportToJSON,
  importFromCSV,
  importFromJSON,
  mergeTasks,
  save,
} from '@tk/core';
import type { Env } from '../middleware.ts';

export function registerIORoutes(app: Hono<Env>): void {
  app.get('/export', (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    let tasks = flatten(file.tasks);

    const status = c.req.query('status');
    const tag = c.req.query('tag');
    const priority = c.req.query('priority');
    const assignee = c.req.query('assignee');
    const dueBefore = c.req.query('dueBefore');
    const dueAfter = c.req.query('dueAfter');
    const format = c.req.query('format') || 'json';

    if (status || tag || priority || assignee || dueBefore || dueAfter) {
      tasks = filterTasks(tasks, {
        ...(status ? { status: status as any } : {}),
        ...(tag ? { tag } : {}),
        ...(priority ? { priority: priority as any } : {}),
        ...(assignee ? { assignee } : {}),
        ...(dueBefore ? { dueBefore } : {}),
        ...(dueAfter ? { dueAfter } : {}),
      } as Parameters<typeof filterTasks>[1]);
    }

    const filename = `tasks.${format}`;
    c.header('Content-Disposition', `attachment; filename="${filename}"`);

    if (format === 'csv') {
      c.header('Content-Type', 'text/csv');
      return c.body(exportToCSV(tasks));
    }

    c.header('Content-Type', 'application/json');
    return c.body(exportToJSON(tasks, file.title));
  });

  app.post('/import', async (c) => {
    const filePath = c.get('tkFile');
    const file = load(filePath);
    const format = c.req.query('format') || 'json';
    const dryRun = c.req.query('dryRun') === 'true';
    const replace = c.req.query('replace') === 'true';

    const contentType = c.req.header('Content-Type') || '';
    const isCsv = contentType.includes('text/csv') || contentType.includes('csv');
    const body = await c.req.text();

    let importedTasks;
    try {
      if (format === 'csv' || isCsv) {
        importedTasks = importFromCSV(body);
      } else {
        const result = importFromJSON(body);
        importedTasks = result.tasks;
        if (result.title) {
          file.title = result.title;
        }
      }
    } catch (err) {
      return c.json(
        {
          error: 'BadRequest',
          message: err instanceof Error ? err.message : 'Import failed',
        },
        400,
      );
    }

    if (replace) {
      file.tasks = importedTasks;
      if (!dryRun) {
        save(filePath, file);
      }
      return c.json({ created: importedTasks.length, updated: 0, warnings: [] });
    }

    const mergeResult = mergeTasks(file, importedTasks);
    if (!dryRun) {
      save(filePath, file);
    }
    return c.json(mergeResult);
  });
}
