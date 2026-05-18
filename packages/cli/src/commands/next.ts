import type { Command } from 'commander';
import { MARKER_FROM_STATUS, getNextActionable, load } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export function nextTask(
  filePath: string,
  opts: { json?: boolean },
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  const task = getNextActionable(file);

  if (opts.json) {
    out(JSON.stringify(task ?? null, null, 2));
    return;
  }

  if (!task) {
    out('No actionable tasks.');
    return;
  }

  out(`[${MARKER_FROM_STATUS[task.status]}] ${task.id} — ${task.title}`);
}

export function registerNext(program: Command): void {
  program
    .command('next')
    .description('Show the next actionable task (status todo with no unmet dependencies)')
    .option('--json', 'output as JSON')
    .action(
      withErrorHandler((filePath, opts: { json?: boolean }) => {
        nextTask(filePath, opts);
      }),
    );
}
