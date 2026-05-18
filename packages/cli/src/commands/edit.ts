import type { Command } from 'commander';
import { editTask as coreEditTask, csvList, load, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export interface EditOptions {
  title?: string;
  deps?: string;
  tags?: string;
  addDeps?: string;
  removeDeps?: string;
  addTags?: string;
  removeTags?: string;
  priority?: 'high' | 'medium' | 'low';
  clearPriority?: boolean;
  due?: string;
  clearDue?: boolean;
  assignee?: string;
  clearAssignee?: boolean;
}

export function editTask(
  filePath: string,
  ids: string[],
  opts: EditOptions,
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  const changes: Parameters<typeof coreEditTask>[2] = {};
  if (opts.title !== undefined) {
    changes.title = opts.title;
  }
  if (opts.deps !== undefined) {
    changes.deps = csvList(opts.deps);
  }
  if (opts.addDeps) {
    changes.addDeps = csvList(opts.addDeps);
  }
  if (opts.removeDeps) {
    changes.removeDeps = csvList(opts.removeDeps);
  }
  if (opts.tags !== undefined) {
    changes.tags = csvList(opts.tags);
  }
  if (opts.addTags) {
    changes.addTags = csvList(opts.addTags);
  }
  if (opts.removeTags) {
    changes.removeTags = csvList(opts.removeTags);
  }
  if (opts.clearPriority) {
    changes.priority = null;
  } else if (opts.priority !== undefined) {
    changes.priority = opts.priority;
  }
  if (opts.clearDue) {
    changes.due = null;
  } else if (opts.due !== undefined) {
    changes.due = opts.due;
  }
  if (opts.clearAssignee) {
    changes.assignee = null;
  } else if (opts.assignee !== undefined) {
    changes.assignee = opts.assignee;
  }
  for (const id of ids) {
    coreEditTask(file, id, changes);
  }
  save(filePath, file);
  out(`Updated ${ids.join(', ')}`);
}

export function registerEdit(program: Command): void {
  program
    .command('edit <ids...>')
    .description('Edit task metadata for one or more tasks')
    .option('--title <title>', 'new title')
    .option('--deps <ids>', 'replace dependency list (comma-separated IDs)')
    .option('--tags <tags>', 'replace tag list (comma-separated)')
    .option('--add-deps <ids>', 'append dependencies (comma-separated IDs)')
    .option('--remove-deps <ids>', 'remove specific dependencies (comma-separated IDs)')
    .option('--add-tags <tags>', 'append tags (comma-separated)')
    .option('--remove-tags <tags>', 'remove specific tags (comma-separated)')
    .option('--priority <level>', 'set priority (high, medium, low)')
    .option('--clear-priority', 'remove priority')
    .option('--due <date>', 'set due date (YYYY-MM-DD)')
    .option('--clear-due', 'remove due date')
    .option('--assignee <name>', 'set assignee')
    .option('--clear-assignee', 'remove assignee')
    .action(
      withErrorHandler((filePath, ids: string[], opts: EditOptions) => {
        editTask(filePath, ids, opts);
      }),
    );
}
