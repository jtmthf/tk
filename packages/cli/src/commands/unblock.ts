import type { Command } from 'commander';
import { unblockTask as coreUnblockTask, load, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export function unblockTask(
  filePath: string,
  ids: string[],
  opts: { message?: string },
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  const statuses: string[] = [];
  for (const id of ids) {
    const task = coreUnblockTask(file, id, opts.message ? { message: opts.message } : {});
    statuses.push(task.status);
  }
  save(filePath, file);
  out(`Unblocked ${ids.join(', ')}`);
}

export function registerUnblock(program: Command): void {
  program
    .command('unblock <ids...>')
    .description('Clear a block — transitions to [>] if was previously doing, otherwise [ ]')
    .option('-m, --message <msg>', 'custom log message')
    .action(
      withErrorHandler((filePath, ids: string[], opts: { message?: string }) => {
        unblockTask(filePath, ids, opts);
      }),
    );
}
