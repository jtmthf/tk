import type { Command } from 'commander';
import {
  MARKER_FROM_STATUS,
  filterTasks,
  flatten,
  load,
  sortTasks,
  type TaskStatus,
} from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export interface ListOptions {
  status?: TaskStatus;
  tag?: string;
  priority?: 'high' | 'medium' | 'low';
  assignee?: string;
  dueBefore?: string;
  dueAfter?: string;
  sort?: 'priority' | 'due';
  json?: boolean;
}

export function listTasks(
  filePath: string,
  opts: ListOptions,
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  let tasks = flatten(file.tasks);
  tasks = filterTasks(tasks, opts);
  if (opts.sort) {
    tasks = sortTasks(tasks, opts.sort);
  }

  if (opts.json) {
    out(JSON.stringify(tasks, null, 2));
    return;
  }

  if (tasks.length === 0) {
    out('No tasks found.');
    return;
  }

  for (const t of tasks) {
    out(`[${MARKER_FROM_STATUS[t.status]}] ${t.id} — ${t.title}`);
  }
}

export function registerList(program: Command): void {
  program
    .command('list')
    .description(
      'List tasks, optionally filtered by status, tag, priority, assignee, or due date. Without --status, filters apply across all statuses including done and cancelled.',
    )
    .option(
      '--status <status>',
      'filter by status (todo, doing, done, blocked, cancelled, needs-review)',
    )
    .option('--tag <tag>', 'filter by tag')
    .option('--priority <level>', 'filter by priority (high, medium, low)')
    .option('--assignee <name>', 'filter by assignee')
    .option('--due-before <date>', 'filter tasks due on or before date (YYYY-MM-DD)')
    .option('--due-after <date>', 'filter tasks due on or after date (YYYY-MM-DD)')
    .option('--sort <field>', 'sort by field (priority, due)')
    .option('--json', 'output as JSON')
    .action(
      withErrorHandler((filePath, opts: ListOptions) => {
        listTasks(filePath, opts);
      }),
    );
}
