import type { Command } from 'commander';
import { startTask as coreStartTask, load, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export function startTask(
  filePath: string,
  ids: string[],
  opts: { message?: string },
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  for (const id of ids) {
    coreStartTask(file, id, opts.message ? { message: opts.message } : {});
  }
  save(filePath, file);
  out(`Started ${ids.join(', ')}`);
}

export function registerStart(program: Command): void {
  program
    .command('start <ids...>')
    .description('Mark one or more tasks as doing ([ ] → [>])')
    .option('-m, --message <msg>', 'custom log message')
    .action(
      withErrorHandler((filePath, ids: string[], opts: { message?: string }) => {
        startTask(filePath, ids, opts);
      }),
    );
}
