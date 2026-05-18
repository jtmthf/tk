import fs from 'node:fs';
import { parse, serialize } from './parser.ts';
import type { Task, TaskFile } from './types.ts';
import { TaskNotFoundError } from './errors.ts';

/** Reads and parses the task file at the given path. Creates a default file if it doesn't exist. */
export function load(filePath: string): TaskFile {
  if (!fs.existsSync(filePath)) {
    const file: TaskFile = { tasks: [], title: 'Tasks' };
    save(filePath, file);
    return file;
  }
  return parse(fs.readFileSync(filePath, 'utf8'));
}

/** Serializes and writes the task file back to disk. */
export function save(filePath: string, file: TaskFile): void {
  fs.writeFileSync(filePath, serialize(file), 'utf8');
}

/** Returns a flat list of all tasks (including subtasks at any depth).
 *  Guarantees unique IDs — a task referenced in multiple places is returned once. */
export function flatten(tasks: Task[]): Task[] {
  const flat = tasks.flatMap((t) => [t, ...flatten(t.subtasks)]);
  return [...new Map(flat.map((t) => [t.id, t])).values()];
}

/** Finds a task by ID across the entire tree. Returns `undefined` if not found. */
export function findById(file: TaskFile, id: string): Task | undefined {
  return flatten(file.tasks).find((t) => t.id === id);
}

/** Finds a task by ID or throws `TaskNotFoundError` with available IDs for fuzzy matching. */
export function requireTask(file: TaskFile, id: string): Task {
  const task = findById(file, id);
  if (!task) {
    const available = flatten(file.tasks).map((t) => t.id);
    throw new TaskNotFoundError(id, available);
  }
  return task;
}

/** Returns all tasks that list `id` in their `deps` array. */
export function findDependents(file: TaskFile, id: string): Task[] {
  return flatten(file.tasks).filter((t) => t.deps.includes(id));
}

/** Recursively removes a task (and its subtasks) from the tree by ID.
 *  Returns the removed task or `undefined` if not found. */
export function removeTask(file: TaskFile, id: string): Task | undefined {
  // Search top-level tasks first
  const topIdx = file.tasks.findIndex((t) => t.id === id);
  if (topIdx !== -1) {
    return file.tasks.splice(topIdx, 1)[0];
  }

  // Recurse into subtasks
  for (const task of file.tasks) {
    const removed = removeFromSubtasks(task, id);
    if (removed) {
      return removed;
    }
  }

  return undefined;
}

function removeFromSubtasks(parent: Task, id: string): Task | undefined {
  const idx = parent.subtasks.findIndex((t) => t.id === id);
  if (idx !== -1) {
    return parent.subtasks.splice(idx, 1)[0];
  }

  for (const child of parent.subtasks) {
    const removed = removeFromSubtasks(child, id);
    if (removed) {
      return removed;
    }
  }

  return undefined;
}

/** Removes `deletedId` from the `deps` array of every task in the file. */
export function removeDepsFromAllTasks(file: TaskFile, deletedId: string): void {
  for (const t of flatten(file.tasks)) {
    t.deps = t.deps.filter((d) => d !== deletedId);
  }
}

/** Returns IDs of tasks that have unmet dependencies (deps not yet `done`). */
export function unresolvedDeps(file: TaskFile, task: Task): string[] {
  const all = flatten(file.tasks);
  return task.deps.filter((depId) => {
    const dep = all.find((t) => t.id === depId);
    return dep === undefined || dep.status !== 'done';
  });
}
