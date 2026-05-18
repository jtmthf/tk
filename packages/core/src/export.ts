import type { Task } from './types.ts';
import { flatten } from './store.ts';

function escapeCsvCell(value: string): string {
  if (value.includes('"')) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  if (value.includes(',') || value.includes('\n') || value.includes('\r')) {
    return `"${value}"`;
  }
  return value;
}

const CSV_HEADER = 'id,title,status,deps,tags,priority,due,assignee,blocked,canceled,parent,log';

function taskToCsvRow(task: Task): string {
  const cells = [
    task.id,
    task.title,
    task.status,
    JSON.stringify(task.deps),
    JSON.stringify(task.tags),
    task.priority ?? '',
    task.due ?? '',
    task.assignee ?? '',
    task.blocked ?? '',
    task.cancelReason ?? '',
    task.parent ?? '',
    JSON.stringify(task.log),
  ];
  return cells.map(escapeCsvCell).join(',');
}

export function exportToCSV(tasks: Task[]): string {
  const allTasks = flatten(tasks);
  const rows = [CSV_HEADER, ...allTasks.map(taskToCsvRow)];
  return `${rows.join('\n')}\n`;
}

export function exportToJSON(tasks: Task[], title?: string): string {
  const allTasks = flatten(tasks);
  const data = title ? { tasks: allTasks, title } : allTasks;
  return `${JSON.stringify(data, null, 2)}\n`;
}
