import type { Command } from 'commander';
import { completeTask, load, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export function doneTask(
  filePath: string,
  ids: string[],
  opts: { message?: string },
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  for (const id of ids) {
    completeTask(file, id, opts.message ? { message: opts.message } : {});
  }
  save(filePath, file);
  out(`Done ${ids.join(', ')}`);
}

export function registerDone(program: Command): void {
  program
    .command('done <ids...>')
    .description('Mark one or more tasks as done ([>] → [x])')
    .option('-m, --message <msg>', 'custom log message')
    .action(
      withErrorHandler((filePath, ids: string[], opts: { message?: string }) => {
        doneTask(filePath, ids, opts);
      }),
    );
}
