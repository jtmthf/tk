import type { Task, TaskFile } from './types.ts';
import { findById, flatten } from './store.ts';
import { createTask } from './operations.ts';

interface CsvParseResult {
  headers: string[];
  rows: string[][];
}

function parseCsv(content: string): CsvParseResult {
  const lines = content.split(/\r?\n/);
  const headers: string[] = [];
  const rows: string[][] = [];
  let inQuotes = false;
  let currentCell = '';
  let currentRow: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      const nextChar = line[i + 1];

      if (inQuotes) {
        if (char === '"') {
          if (nextChar === '"') {
            currentCell += '"';
            i++; // Skip next quote
          } else {
            inQuotes = false;
          }
        } else {
          currentCell += char;
        }
      } else if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentCell);
        currentCell = '';
      } else {
        currentCell += char;
      }
    }

    if (inQuotes) {
      // Multi-line cell — continue to next line
      currentCell += '\n';
    } else {
      // End of row
      currentRow.push(currentCell);
      if (currentRow.length > 1 || currentRow[0] !== '') {
        if (headers.length === 0) {
          headers.push(...currentRow);
        } else {
          rows.push(currentRow);
        }
      }
      currentRow = [];
      currentCell = '';
    }
  }

  // Handle last row if file doesn't end with newline
  if (currentCell !== '' || currentRow.length > 0) {
    currentRow.push(currentCell);
    if (headers.length === 0) {
      headers.push(...currentRow);
    } else if (currentRow.length > 1 || currentRow[0] !== '') {
      rows.push(currentRow);
    }
  }

  return { headers, rows };
}

function getCell(row: string[], headers: string[], column: string): string {
  const idx = headers.indexOf(column);
  return idx !== -1 ? (row[idx] ?? '') : '';
}

function parseJsonArray(cell: string): unknown[] {
  if (!cell || cell.trim() === '') {
    return [];
  }
  try {
    return JSON.parse(cell) as unknown[];
  } catch {
    return [];
  }
}

function rowToTask(row: string[], headers: string[]): Task {
  const id = getCell(row, headers, 'id');
  const title = getCell(row, headers, 'title');
  const status = getCell(row, headers, 'status') as Task['status'];
  const deps = parseJsonArray(getCell(row, headers, 'deps')) as string[];
  const tags = parseJsonArray(getCell(row, headers, 'tags')) as string[];
  const priority = getCell(row, headers, 'priority') || undefined;
  const due = getCell(row, headers, 'due') || undefined;
  const assignee = getCell(row, headers, 'assignee') || undefined;
  const blocked = getCell(row, headers, 'blocked') || undefined;
  const cancelReason = getCell(row, headers, 'canceled') || undefined;
  const parent = getCell(row, headers, 'parent') || undefined;
  const log = parseJsonArray(getCell(row, headers, 'log')) as Task['log'];

  const task: Task = {
    deps,
    id,
    log,
    status,
    subtasks: [],
    tags,
    title,
  };

  if (priority) {
    task.priority = priority as 'high' | 'medium' | 'low';
  }
  if (due) {
    task.due = due;
  }
  if (assignee) {
    task.assignee = assignee;
  }
  if (blocked) {
    task.blocked = blocked;
  }
  if (cancelReason) {
    task.cancelReason = cancelReason;
  }
  if (parent) {
    task.parent = parent;
  }

  return task;
}

export function importFromCSV(content: string): Task[] {
  const { headers, rows } = parseCsv(content);
  if (headers.length === 0) {
    return [];
  }
  return rows.map((row) => rowToTask(row, headers));
}

export function importFromJSON(content: string): { title?: string; tasks: Task[] } {
  const parsed = JSON.parse(content) as unknown;
  if (Array.isArray(parsed)) {
    return { tasks: parsed as Task[] };
  }
  if (typeof parsed === 'object' && parsed !== null && 'tasks' in parsed) {
    const obj = parsed as { title?: string; tasks: Task[] };
    const result: { title?: string; tasks: Task[] } = { tasks: obj.tasks };
    if (obj.title) {
      result.title = obj.title;
    }
    return result;
  }
  throw new Error('JSON import must be a TaskFile object or an array of tasks');
}

export interface MergeResult {
  created: number;
  updated: number;
  warnings: string[];
}

export function mergeTasks(
  file: TaskFile,
  importedTasks: Task[],
  opts?: { onWarning?: (msg: string) => void },
): MergeResult {
  const result: MergeResult = { created: 0, updated: 0, warnings: [] };

  function warn(msg: string): void {
    result.warnings.push(msg);
    opts?.onWarning?.(msg);
  }

  // First pass: create or update tasks
  for (const imported of importedTasks) {
    const existing = findById(file, imported.id);

    if (existing) {
      // Update existing task
      existing.title = imported.title;
      existing.status = imported.status;
      existing.deps = imported.deps;
      existing.tags = imported.tags;
      if (imported.priority !== undefined) {
        existing.priority = imported.priority;
      } else {
        delete existing.priority;
      }
      if (imported.due !== undefined) {
        existing.due = imported.due;
      } else {
        delete existing.due;
      }
      if (imported.assignee !== undefined) {
        existing.assignee = imported.assignee;
      } else {
        delete existing.assignee;
      }
      if (imported.blocked !== undefined) {
        existing.blocked = imported.blocked;
      } else {
        delete existing.blocked;
      }
      if (imported.cancelReason !== undefined) {
        existing.cancelReason = imported.cancelReason;
      } else {
        delete existing.cancelReason;
      }
      if (imported.log && imported.log.length > 0) {
        existing.log = imported.log;
      }
      result.updated++;
    } else {
      // Create new task with explicit ID
      const createOpts: Parameters<typeof createTask>[2] = { id: imported.id };
      if (imported.deps.length > 0) {
        createOpts.deps = imported.deps;
      }
      if (imported.tags.length > 0) {
        createOpts.tags = imported.tags;
      }
      if (imported.priority) {
        createOpts.priority = imported.priority;
      }
      if (imported.due) {
        createOpts.due = imported.due;
      }
      if (imported.assignee) {
        createOpts.assignee = imported.assignee;
      }
      createTask(file, imported.title, createOpts);
      result.created++;
    }
  }

  // Second pass: handle parent references and subtask placement
  for (const imported of importedTasks) {
    if (imported.parent) {
      const task = findById(file, imported.id);
      const parent = findById(file, imported.parent);
      if (task && parent) {
        // Remove from top-level if it was added there
        const topLevelIdx = file.tasks.findIndex((t) => t.id === task.id);
        if (topLevelIdx !== -1) {
          file.tasks.splice(topLevelIdx, 1);
        }
        // Remove from old parent if any
        if (task.parent && task.parent !== imported.parent) {
          const oldParent = findById(file, task.parent);
          if (oldParent) {
            const idx = oldParent.subtasks.findIndex((t) => t.id === task.id);
            if (idx !== -1) {
              oldParent.subtasks.splice(idx, 1);
            }
          }
        }
        // Add to new parent if not already there
        if (!parent.subtasks.some((t) => t.id === task.id)) {
          parent.subtasks.push(task);
        }
        task.parent = imported.parent;
      } else if (task) {
        warn(`Parent ${imported.parent} not found for task ${imported.id}`);
      }
    }
  }

  // Third pass: reconcile dangling dep references
  const allIds = new Set(flatten(file.tasks).map((t) => t.id));
  for (const task of flatten(file.tasks)) {
    const dangling = task.deps.filter((d) => !allIds.has(d));
    if (dangling.length > 0) {
      warn(`Task ${task.id} has dangling dependencies: ${dangling.join(', ')}`);
    }
  }

  return result;
}
