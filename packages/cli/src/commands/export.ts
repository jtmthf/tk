import type { Command } from 'commander';
import { exportToCSV, exportToJSON, filterTasks, flatten, load } from '@tk/core';
import { withErrorHandler } from '../ui.ts';
import { writeFileSync } from 'node:fs';

export interface ExportOptions {
  format?: string;
  output?: string;
  status?: string;
  tag?: string;
  priority?: string;
  assignee?: string;
  dueBefore?: string;
  dueAfter?: string;
}

export function exportTasks(
  filePath: string,
  opts: ExportOptions,
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  let tasks = flatten(file.tasks);

  const filters: Parameters<typeof filterTasks>[1] = {};
  if (opts.status) {
    filters.status = opts.status as
      | 'todo'
      | 'doing'
      | 'done'
      | 'blocked'
      | 'cancelled'
      | 'needs-review';
  }
  if (opts.tag) {
    filters.tag = opts.tag;
  }
  if (opts.priority) {
    filters.priority = opts.priority as 'high' | 'medium' | 'low';
  }
  if (opts.assignee) {
    filters.assignee = opts.assignee;
  }
  if (opts.dueBefore) {
    filters.dueBefore = opts.dueBefore;
  }
  if (opts.dueAfter) {
    filters.dueAfter = opts.dueAfter;
  }

  if (Object.keys(filters).length > 0) {
    tasks = filterTasks(tasks, filters);
  }

  const format = opts.format ?? 'json';
  let content: string;

  if (format === 'csv') {
    content = exportToCSV(tasks);
  } else {
    content = exportToJSON(tasks, file.title);
  }

  if (opts.output) {
    writeFileSync(opts.output, content);
    out(`Exported ${tasks.length} tasks to ${opts.output} (${format})`);
  } else {
    out(content.trimEnd());
  }
}

export function registerExport(program: Command): void {
  program
    .command('export')
    .description('Export tasks to CSV or JSON')
    .option('--format <format>', 'output format: csv or json (default: json)')
    .option('--output <file>', 'write to file instead of stdout')
    .option('--status <status>', 'filter by status')
    .option('--tag <tag>', 'filter by tag')
    .option('--priority <level>', 'filter by priority')
    .option('--assignee <name>', 'filter by assignee')
    .option('--due-before <date>', 'filter tasks due before YYYY-MM-DD')
    .option('--due-after <date>', 'filter tasks due after YYYY-MM-DD')
    .action(
      withErrorHandler((filePath, opts: ExportOptions) => {
        exportTasks(filePath, opts);
      }),
    );
}
