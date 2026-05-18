import type { Command } from 'commander';
import { blockTask as coreBlockTask, load, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export function blockTask(
  filePath: string,
  ids: string[],
  reason: string,
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  for (const id of ids) {
    coreBlockTask(file, id, reason);
  }
  save(filePath, file);
  out(`Blocked ${ids.join(', ')}: ${reason}`);
}

export function registerBlock(program: Command): void {
  program
    .command('block <ids...>')
    .description('Mark one or more tasks as blocked (→ [!])')
    .option('--reason <reason>', 'reason for blocking')
    .action(
      withErrorHandler((filePath, ids: string[], opts: { reason?: string }) => {
        if (!opts.reason) {
          throw new Error('--reason is required when blocking tasks');
        }
        blockTask(filePath, ids, opts.reason);
      }),
    );
}
