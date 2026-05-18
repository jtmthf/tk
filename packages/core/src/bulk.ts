import type { Task, TaskFile } from './types.ts';
import { requireTask } from './store.ts';
import { today } from './utils.ts';
import {
  addLogEntry,
  blockTask,
  cancelTask,
  completeTask,
  editTask,
  markForReview,
  startTask,
  unblockTask,
} from './operations.ts';

export interface BulkUpdateOptions {
  ids: string[];
  status?: 'doing' | 'done' | 'blocked' | 'cancelled' | 'needs-review';
  unblock?: boolean;
  reason?: string;
  message?: string;
  title?: string;
  addDeps?: string[];
  removeDeps?: string[];
  addTags?: string[];
  removeTags?: string[];
  priority?: 'high' | 'medium' | 'low' | null;
  due?: string | null;
  assignee?: string | null;
  logMessage?: string;
}

export function bulkUpdateTasks(file: TaskFile, opts: BulkUpdateOptions): Task[] {
  const statusCount = (opts.status ? 1 : 0) + (opts.unblock ? 1 : 0);
  if (statusCount > 1) {
    throw new Error('Only one status transition can be specified at a time');
  }

  if (opts.status === 'blocked' && !opts.reason) {
    throw new Error('Reason is required when blocking tasks');
  }

  // Validate all IDs exist before making any changes
  for (const id of opts.ids) {
    requireTask(file, id);
  }

  const results: Task[] = [];
  const date = today();

  for (const id of opts.ids) {
    // Step 1: Status transition
    if (opts.status) {
      const transitionOpts: { message?: string; date: string } = { date };
      if (opts.message) {
        transitionOpts.message = opts.message;
      }
      switch (opts.status) {
        case 'doing': {
          startTask(file, id, transitionOpts);
          break;
        }
        case 'done': {
          completeTask(file, id, transitionOpts);
          break;
        }
        case 'blocked': {
          blockTask(file, id, opts.reason!, { date });
          break;
        }
        case 'cancelled': {
          cancelTask(file, id, opts.reason, { date });
          break;
        }
        case 'needs-review': {
          markForReview(file, id, transitionOpts);
          break;
        }
      }
    } else if (opts.unblock) {
      const unblockOpts: { message?: string; date: string } = { date };
      if (opts.message) {
        unblockOpts.message = opts.message;
      }
      unblockTask(file, id, unblockOpts);
    }

    // Step 2: Metadata changes
    const changes: Parameters<typeof editTask>[2] = {};
    if (opts.title !== undefined) {
      changes.title = opts.title;
    }
    if (opts.addDeps) {
      changes.addDeps = opts.addDeps;
    }
    if (opts.removeDeps) {
      changes.removeDeps = opts.removeDeps;
    }
    if (opts.addTags) {
      changes.addTags = opts.addTags;
    }
    if (opts.removeTags) {
      changes.removeTags = opts.removeTags;
    }
    if (opts.priority !== undefined) {
      changes.priority = opts.priority;
    }
    if (opts.due !== undefined) {
      changes.due = opts.due;
    }
    if (opts.assignee !== undefined) {
      changes.assignee = opts.assignee;
    }

    if (Object.keys(changes).length > 0) {
      editTask(file, id, changes, { date });
    }

    // Step 3: Additional log entry
    if (opts.logMessage) {
      addLogEntry(file, id, opts.logMessage, date);
    }

    results.push(requireTask(file, id));
  }

  return results;
}
