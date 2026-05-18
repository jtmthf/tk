import type { Command } from 'commander';
import { addLogEntry, load, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export function logTask(
  filePath: string,
  ids: string[],
  message: string,
  opts: { date?: string },
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  for (const id of ids) {
    addLogEntry(file, id, message, opts.date);
  }
  save(filePath, file);
  out(`Logged on ${ids.join(', ')}: ${message}`);
}

export function registerLog(program: Command): void {
  program
    .command('log <ids...>')
    .description('Append a dated log entry to one or more tasks')
    .option('-m, --message <msg>', 'log message')
    .option('--date <date>', 'log date in YYYY-MM-DD format (defaults to today)')
    .action(
      withErrorHandler((filePath, ids: string[], opts: { message?: string; date?: string }) => {
        if (!opts.message) {
          throw new Error('--message (-m) is required');
        }
        logTask(filePath, ids, opts.message, opts);
      }),
    );
}
