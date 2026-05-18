import type { Command } from 'commander';
import { cancelTask as coreCancelTask, load, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export function cancelTask(
  filePath: string,
  ids: string[],
  reason: string | undefined,
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  for (const id of ids) {
    coreCancelTask(file, id, reason);
  }
  save(filePath, file);
  out(reason ? `Cancelled ${ids.join(', ')}: ${reason}` : `Cancelled ${ids.join(', ')}`);
}

export function registerCancel(program: Command): void {
  program
    .command('cancel <ids...>')
    .description('Cancel one or more tasks with an optional reason (→ [-])')
    .option('--reason <reason>', 'optional reason for cancellation')
    .action(
      withErrorHandler((filePath, ids: string[], opts: { reason?: string }) => {
        cancelTask(filePath, ids, opts.reason);
      }),
    );
}
