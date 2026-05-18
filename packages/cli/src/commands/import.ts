import type { Command } from 'commander';
import { importFromCSV, importFromJSON, load, mergeTasks, save } from '@tk/core';
import { withErrorHandler } from '../ui.ts';
import { readFileSync } from 'node:fs';

export interface ImportOptions {
  format?: string;
  dryRun?: boolean;
  replace?: boolean;
}

function detectFormat(filePath: string, explicit?: string): 'csv' | 'json' {
  if (explicit) {
    if (explicit === 'csv' || explicit === 'json') {
      return explicit;
    }
    throw new Error(`Unknown format: ${explicit}. Use csv or json.`);
  }
  if (filePath.endsWith('.csv')) {
    return 'csv';
  }
  if (filePath.endsWith('.json')) {
    return 'json';
  }
  throw new Error(`Cannot detect format for ${filePath}. Use --format csv|json.`);
}

export function importTasks(
  tkFilePath: string,
  importFilePath: string,
  opts: ImportOptions,
  out: (s: string) => void = console.log,
): void {
  const format = detectFormat(importFilePath, opts.format);
  const content = readFileSync(importFilePath, 'utf8');

  const file = load(tkFilePath);

  if (opts.replace) {
    file.tasks = [];
  }

  const { title, tasks: importedTasks } =
    format === 'csv'
      ? { tasks: importFromCSV(content), title: undefined }
      : importFromJSON(content);

  if (title && opts.replace) {
    file.title = title;
  }

  const warnings: string[] = [];
  const result = mergeTasks(file, importedTasks, {
    onWarning: (msg) => warnings.push(msg),
  });

  if (!opts.dryRun) {
    save(tkFilePath, file);
  }

  const action = opts.dryRun ? 'Would import' : 'Imported';
  out(
    `${action} ${importedTasks.length} tasks (${result.created} new, ${result.updated} updated) into ${tkFilePath}`,
  );
  if (warnings.length > 0) {
    for (const w of warnings) {
      out(`  Warning: ${w}`);
    }
  }
}

export function registerImport(program: Command): void {
  program
    .command('import <file>')
    .description('Import tasks from a CSV or JSON file')
    .option('--format <format>', 'file format: csv or json (auto-detected from extension)')
    .option('--dry-run', 'preview changes without saving')
    .option('--replace', 'replace all existing tasks instead of merging')
    .action(
      withErrorHandler((filePath, importFilePath: string, opts: ImportOptions) => {
        importTasks(filePath, importFilePath, opts);
      }),
    );
}
