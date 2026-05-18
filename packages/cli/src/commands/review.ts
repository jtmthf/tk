import type { Command } from 'commander';
import { load, markForReview, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export function reviewTask(
  filePath: string,
  ids: string[],
  opts: { message?: string },
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  for (const id of ids) {
    markForReview(file, id, opts.message ? { message: opts.message } : {});
  }
  save(filePath, file);
  out(`Marked ${ids.join(', ')} for review`);
}

export function registerReview(program: Command): void {
  program
    .command('review <ids...>')
    .description('Mark one or more tasks as needing review (→ [?])')
    .option('-m, --message <msg>', 'custom log message')
    .action(
      withErrorHandler((filePath, ids: string[], opts: { message?: string }) => {
        reviewTask(filePath, ids, opts);
      }),
    );
}
