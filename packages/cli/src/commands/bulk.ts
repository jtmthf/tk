import type { Command } from 'commander';
import { bulkUpdateTasks, csvList, load, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export interface BulkOptions {
  start?: boolean;
  done?: boolean;
  block?: boolean;
  blockReason?: string;
  unblock?: boolean;
  cancel?: boolean;
  cancelReason?: string;
  review?: boolean;
  message?: string;
  log?: string;
  title?: string;
  tagAdd?: string;
  tagRm?: string;
  depAdd?: string;
  depRm?: string;
  priority?: 'high' | 'medium' | 'low';
  clearPriority?: boolean;
  due?: string;
  clearDue?: boolean;
  assignee?: string;
  clearAssignee?: boolean;
}

function countStatusFlags(opts: BulkOptions): number {
  let count = 0;
  if (opts.start) {
    count++;
  }
  if (opts.done) {
    count++;
  }
  if (opts.block) {
    count++;
  }
  if (opts.unblock) {
    count++;
  }
  if (opts.cancel) {
    count++;
  }
  if (opts.review) {
    count++;
  }
  return count;
}

export function bulkTasks(
  filePath: string,
  ids: string[],
  opts: BulkOptions,
  out: (s: string) => void = console.log,
): void {
  if (countStatusFlags(opts) > 1) {
    throw new Error(
      'Only one status transition can be specified at a time. Use --start, --done, --block, --unblock, --cancel, or --review.',
    );
  }

  let status: 'doing' | 'done' | 'blocked' | 'cancelled' | 'needs-review' | undefined;
  if (opts.start) {
    status = 'doing';
  } else if (opts.done) {
    status = 'done';
  } else if (opts.block) {
    status = 'blocked';
  } else if (opts.cancel) {
    status = 'cancelled';
  } else if (opts.review) {
    status = 'needs-review';
  }

  if (status === 'blocked' && !opts.blockReason) {
    throw new Error('--block-reason is required when using --block');
  }

  const file = load(filePath);

  const bulkOpts: Parameters<typeof bulkUpdateTasks>[1] = { ids };
  if (status) {
    bulkOpts.status = status;
  }
  if (opts.unblock) {
    bulkOpts.unblock = true;
  }
  const reason = opts.blockReason ?? opts.cancelReason;
  if (reason) {
    bulkOpts.reason = reason;
  }
  if (opts.message) {
    bulkOpts.message = opts.message;
  }
  if (opts.title) {
    bulkOpts.title = opts.title;
  }
  if (opts.depAdd) {
    bulkOpts.addDeps = csvList(opts.depAdd);
  }
  if (opts.depRm) {
    bulkOpts.removeDeps = csvList(opts.depRm);
  }
  if (opts.tagAdd) {
    bulkOpts.addTags = csvList(opts.tagAdd);
  }
  if (opts.tagRm) {
    bulkOpts.removeTags = csvList(opts.tagRm);
  }
  if (opts.clearPriority) {
    bulkOpts.priority = null;
  } else if (opts.priority) {
    bulkOpts.priority = opts.priority;
  }
  if (opts.clearDue) {
    bulkOpts.due = null;
  } else if (opts.due) {
    bulkOpts.due = opts.due;
  }
  if (opts.clearAssignee) {
    bulkOpts.assignee = null;
  } else if (opts.assignee) {
    bulkOpts.assignee = opts.assignee;
  }
  if (opts.log) {
    bulkOpts.logMessage = opts.log;
  }

  bulkUpdateTasks(file, bulkOpts);
  save(filePath, file);

  const idsStr = ids.join(', ');
  const changes: string[] = [];
  if (status) {
    changes.push(status);
  }
  if (opts.unblock) {
    changes.push('unblocked');
  }
  if (opts.title) {
    changes.push('title updated');
  }
  if (opts.tagAdd || opts.tagRm) {
    changes.push('tags updated');
  }
  if (opts.depAdd || opts.depRm) {
    changes.push('deps updated');
  }
  if (opts.priority !== undefined || opts.clearPriority) {
    changes.push('priority updated');
  }
  if (opts.due !== undefined || opts.clearDue) {
    changes.push('due updated');
  }
  if (opts.assignee !== undefined || opts.clearAssignee) {
    changes.push('assignee updated');
  }
  if (opts.log) {
    changes.push('log added');
  }

  if (changes.length === 0) {
    out(`No changes applied to ${idsStr}`);
  } else {
    out(`Updated ${idsStr} (${changes.join(', ')})`);
  }
}

export function registerBulk(program: Command): void {
  program
    .command('bulk <ids...>')
    .description('Apply multiple changes to one or more tasks')
    .option('--start', 'mark as doing')
    .option('--done', 'mark as done')
    .option('--block', 'mark as blocked')
    .option('--block-reason <reason>', 'reason for blocking (required with --block)')
    .option('--unblock', 'clear block')
    .option('--cancel', 'cancel task')
    .option('--cancel-reason <reason>', 'optional reason for cancellation')
    .option('--review', 'mark for review')
    .option('-m, --message <msg>', 'custom log message for status transition')
    .option('--log <message>', 'append additional log entry')
    .option('--title <title>', 'change title')
    .option('--tag-add <tags>', 'append tags (comma-separated)')
    .option('--tag-rm <tags>', 'remove tags (comma-separated)')
    .option('--dep-add <ids>', 'append dependencies (comma-separated IDs)')
    .option('--dep-rm <ids>', 'remove dependencies (comma-separated IDs)')
    .option('--priority <level>', 'set priority (high, medium, low)')
    .option('--clear-priority', 'remove priority')
    .option('--due <date>', 'set due date (YYYY-MM-DD)')
    .option('--clear-due', 'remove due date')
    .option('--assignee <name>', 'set assignee')
    .option('--clear-assignee', 'remove assignee')
    .action(
      withErrorHandler((filePath, ids: string[], opts: BulkOptions) => {
        bulkTasks(filePath, ids, opts);
      }),
    );
}
