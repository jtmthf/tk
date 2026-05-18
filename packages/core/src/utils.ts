import { flatten } from './store.ts';
import type { Task, TaskStatus } from './types.ts';

export function today(override?: string): string {
  return override ?? process.env.TK_TODAY ?? new Date().toISOString().split('T')[0]!;
}

export function csvList(s: string): string[] {
  return s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
}

export function dedup<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

export function nextId(tasks: Task[]): string {
  let max = 0;
  for (const t of flatten(tasks)) {
    const n = parseInt(t.id.slice(1), 10);
    if (!isNaN(n) && n > max) {
      max = n;
    }
  }
  return `T${max + 1}`;
}

/** Replay the event log to find the status that was active before the most recent block. */
export function inferPreviousStatus(task: Task): TaskStatus {
  let blockedIdx = -1;
  for (let i = task.log.length - 1; i >= 0; i--) {
    if (task.log[i]!.status === 'blocked') {
      blockedIdx = i;
      break;
    }
  }
  if (blockedIdx === -1) {
    return 'todo';
  }

  for (let i = blockedIdx - 1; i >= 0; i--) {
    const { status } = task.log[i]!;
    if (status !== undefined && status !== 'blocked') {
      return status;
    }
  }

  return 'todo';
}
