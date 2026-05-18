import type { Command } from 'commander';
import { load, MARKER_FROM_STATUS, requireTask, type Task } from '@tk/core';
import { withErrorHandler } from '../ui.ts';

function renderTask(task: Task, out: (s: string) => void): void {
  out(`[${MARKER_FROM_STATUS[task.status]}] ${task.id} — ${task.title}`);
  out(`  status: ${task.status}`);
  if (task.deps.length > 0) {
    out(`  deps: ${task.deps.join(', ')}`);
  }
  if (task.tags.length > 0) {
    out(`  tags: ${task.tags.join(', ')}`);
  }
  if (task.priority) {
    out(`  priority: ${task.priority}`);
  }
  if (task.due) {
    out(`  due: ${task.due}`);
  }
  if (task.assignee) {
    out(`  assignee: ${task.assignee}`);
  }
  if (task.blocked) {
    out(`  blocked: ${task.blocked}`);
  }
  if (task.cancelReason) {
    out(`  cancelReason: ${task.cancelReason}`);
  }
  if (task.parent) {
    out(`  parent: ${task.parent}`);
  }
  if (task.log.length > 0) {
    out('  log:');
    for (const e of task.log) {
      out(`    ${e.date} — ${e.message}`);
    }
  }
  if (task.subtasks.length > 0) {
    out('  subtasks:');
    for (const s of task.subtasks) {
      out(`    [${MARKER_FROM_STATUS[s.status]}] ${s.id} — ${s.title}`);
    }
  }
}

export function showTask(
  filePath: string,
  id: string,
  opts: { json?: boolean },
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath);
  const task = requireTask(file, id);

  if (opts.json) {
    out(JSON.stringify(task, null, 2));
    return;
  }

  renderTask(task, out);
}

export function registerShow(program: Command): void {
  program
    .command('show <id>')
    .description('Show details for a single task')
    .option('--json', 'output as JSON')
    .action(
      withErrorHandler((filePath, id: string, opts: { json?: boolean }) => {
        showTask(filePath, id, opts);
      }),
    );
}
