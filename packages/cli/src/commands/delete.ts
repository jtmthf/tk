import type { Command } from 'commander';
import { deleteTask as coreDeleteTask, load, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export interface DeleteOptions {
  keepSubtasks?: boolean;
  force?: boolean;
}

export function deleteTask(
  filePath: string,
  ids: string[],
  opts: DeleteOptions,
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  let keptSubtasks = 0;
  for (const id of ids) {
    const task = coreDeleteTask(file, id, opts);
    if (opts.keepSubtasks) {
      keptSubtasks += task.subtasks.length;
    }
  }
  save(filePath, file);
  const subMsg =
    opts.keepSubtasks && keptSubtasks > 0
      ? ` (kept ${keptSubtasks} subtask${keptSubtasks === 1 ? '' : 's'})`
      : '';
  out(`Deleted ${ids.join(', ')}${subMsg}`);
}

export function registerDelete(program: Command): void {
  program
    .command('delete <ids...>')
    .description('Delete one or more tasks and their subtasks')
    .option('--keep-subtasks', 'promote subtasks instead of deleting them')
    .option('--force', 'delete even if other tasks depend on this one')
    .action(
      withErrorHandler((filePath, ids: string[], opts: DeleteOptions) => {
        deleteTask(filePath, ids, opts);
      }),
    );
}
