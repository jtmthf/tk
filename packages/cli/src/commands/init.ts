import type { Command } from 'commander';
import { save, type TaskFile } from '@tk/core';
import fs from 'node:fs';
import { withErrorHandler } from '../ui.ts';

export interface InitOptions {
  force?: boolean;
}

export function initTaskFile(
  filePath: string,
  opts: InitOptions,
  out: (s: string) => void = console.log,
): void {
  if (fs.existsSync(filePath) && !opts.force) {
    out(`Task file already exists: ${filePath}`);
    return;
  }
  const file: TaskFile = { tasks: [], title: 'Tasks' };
  save(filePath, file);
  out(`Initialized ${filePath}`);
}

export function registerInit(program: Command): void {
  program
    .command('init')
    .description('Create a new .tk task file')
    .option('--force', 'overwrite existing file')
    .action(
      withErrorHandler((filePath, opts: InitOptions) => {
        initTaskFile(filePath, opts);
      }),
    );
}
