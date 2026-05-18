import type { Command } from 'commander';
import { createTask, csvList, load, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

export interface AddOptions {
  parent?: string;
  deps?: string;
  tags?: string;
}

export function addTask(
  filePath: string,
  title: string,
  opts: AddOptions,
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  const createOpts: Parameters<typeof createTask>[2] = {};
  if (opts.parent) {
    createOpts.parent = opts.parent;
  }
  if (opts.deps) {
    createOpts.deps = csvList(opts.deps);
  }
  if (opts.tags) {
    createOpts.tags = csvList(opts.tags);
  }
  const task = createTask(file, title, createOpts);
  save(filePath, file);
  out(`Added ${task.id} — ${task.title}`);
}

export function registerAdd(program: Command): void {
  program
    .command('add <title>')
    .description('Add a new task')
    .option('--parent <id>', 'make this a subtask of <id>')
    .option('--deps <ids>', 'comma-separated list of dependency IDs')
    .option('--tags <tags>', 'comma-separated list of tags')
    .action(
      withErrorHandler((filePath, title: string, opts: AddOptions) => {
        addTask(filePath, title, opts);
      }),
    );
}
