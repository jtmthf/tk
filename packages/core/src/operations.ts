import type { LogEntry, Task, TaskFile, TaskStatus } from './types.ts';
import {
  findDependents,
  flatten,
  removeDepsFromAllTasks,
  removeTask,
  requireTask,
  unresolvedDeps,
} from './store.ts';
import { dedup, inferPreviousStatus, nextId, today } from './utils.ts';

export interface CreateTaskOptions {
  id?: string;
  parent?: string;
  deps?: string[];
  tags?: string[];
  priority?: 'high' | 'medium' | 'low';
  due?: string;
  assignee?: string;
}

export function createTask(file: TaskFile, title: string, opts: CreateTaskOptions = {}): Task {
  const id = opts.id ?? nextId(file.tasks);

  // Validate explicit ID doesn't already exist
  if (opts.id) {
    const existing = flatten(file.tasks).find((t) => t.id === opts.id);
    if (existing) {
      throw new Error(`Task with ID ${opts.id} already exists`);
    }
  }

  const task: Task = {
    deps: opts.deps ?? [],
    id,
    log: [],
    status: 'todo',
    subtasks: [],
    tags: opts.tags ?? [],
    title,
  };

  if (opts.priority !== undefined) {
    task.priority = opts.priority;
  }
  if (opts.due !== undefined) {
    task.due = opts.due;
  }
  if (opts.assignee !== undefined) {
    task.assignee = opts.assignee;
  }

  if (opts.parent) {
    const parent = requireTask(file, opts.parent);
    task.parent = opts.parent;
    parent.subtasks.push(task);
  } else {
    file.tasks.push(task);
  }

  return task;
}

export interface StatusTransitionOptions {
  message?: string;
  date?: string;
}

export function startTask(file: TaskFile, id: string, opts?: StatusTransitionOptions): Task {
  const task = requireTask(file, id);
  task.status = 'doing';
  task.log.push({
    date: opts?.date ?? today(),
    message: opts?.message ?? 'started',
    status: 'doing',
  });
  return task;
}

export function completeTask(file: TaskFile, id: string, opts?: StatusTransitionOptions): Task {
  const task = requireTask(file, id);
  task.status = 'done';
  task.log.push({
    date: opts?.date ?? today(),
    message: opts?.message ?? 'done',
    status: 'done',
  });
  return task;
}

export function blockTask(
  file: TaskFile,
  id: string,
  reason: string,
  opts?: { date?: string },
): Task {
  const task = requireTask(file, id);
  task.status = 'blocked';
  task.blocked = reason;
  task.log.push({
    date: opts?.date ?? today(),
    message: `blocked: ${reason}`,
    status: 'blocked',
  });
  return task;
}

export function unblockTask(file: TaskFile, id: string, opts?: StatusTransitionOptions): Task {
  const task = requireTask(file, id);
  const restoredStatus = inferPreviousStatus(task);
  task.status = restoredStatus;
  delete task.blocked;
  task.log.push({
    date: opts?.date ?? today(),
    message: opts?.message ?? 'unblocked',
    status: restoredStatus,
  });
  return task;
}

export function cancelTask(
  file: TaskFile,
  id: string,
  reason?: string,
  opts?: { date?: string },
): Task {
  const task = requireTask(file, id);
  task.status = 'cancelled';
  if (reason) {
    task.cancelReason = reason;
    task.log.push({
      date: opts?.date ?? today(),
      message: `cancelled: ${reason}`,
      status: 'cancelled',
    });
  } else {
    delete task.cancelReason;
    task.log.push({
      date: opts?.date ?? today(),
      message: 'cancelled',
      status: 'cancelled',
    });
  }
  return task;
}

export function markForReview(file: TaskFile, id: string, opts?: StatusTransitionOptions): Task {
  const task = requireTask(file, id);
  task.status = 'needs-review';
  task.log.push({
    date: opts?.date ?? today(),
    message: opts?.message ?? 'submitted for review',
    status: 'needs-review',
  });
  return task;
}

export interface EditTaskChanges {
  title?: string;
  deps?: string[];
  addDeps?: string[];
  removeDeps?: string[];
  tags?: string[];
  addTags?: string[];
  removeTags?: string[];
  priority?: 'high' | 'medium' | 'low' | null;
  due?: string | null;
  assignee?: string | null;
}

export function editTask(
  file: TaskFile,
  id: string,
  changes: EditTaskChanges,
  opts?: { date?: string },
): Task {
  const task = requireTask(file, id);

  if (changes.title !== undefined) {
    task.title = changes.title;
  }

  if (changes.deps !== undefined) {
    task.deps = changes.deps;
  } else {
    if (changes.addDeps) {
      task.deps = dedup([...task.deps, ...changes.addDeps]);
    }
    if (changes.removeDeps) {
      const toRemove = new Set(changes.removeDeps);
      task.deps = task.deps.filter((d) => !toRemove.has(d));
    }
  }

  // Enforce dependency integrity: if a doing task gains unmet deps, block it
  if (task.status === 'doing') {
    const unresolved = unresolvedDeps(file, task);
    if (unresolved.length > 0) {
      task.status = 'blocked';
      task.blocked = `waiting on ${unresolved.join(', ')}`;
      task.log.push({
        date: opts?.date ?? today(),
        message: `blocked: waiting on ${unresolved.join(', ')}`,
        status: 'blocked',
      });
    }
  }

  if (changes.tags !== undefined) {
    task.tags = changes.tags;
  } else {
    if (changes.addTags) {
      task.tags = dedup([...task.tags, ...changes.addTags]);
    }
    if (changes.removeTags) {
      const toRemove = new Set(changes.removeTags);
      task.tags = task.tags.filter((t) => !toRemove.has(t));
    }
  }

  if (changes.priority !== undefined) {
    if (changes.priority === null) {
      delete task.priority;
    } else {
      task.priority = changes.priority;
    }
  }
  if (changes.due !== undefined) {
    if (changes.due === null) {
      delete task.due;
    } else {
      task.due = changes.due;
    }
  }
  if (changes.assignee !== undefined) {
    if (changes.assignee === null) {
      delete task.assignee;
    } else {
      task.assignee = changes.assignee;
    }
  }

  return task;
}

export interface DeleteTaskOptions {
  keepSubtasks?: boolean;
  force?: boolean;
}

function promoteSubtasks(file: TaskFile, task: Task, parentId?: string): void {
  const { subtasks } = task;
  if (subtasks.length === 0) {
    return;
  }

  for (const sub of subtasks) {
    delete sub.parent;
  }

  if (parentId) {
    const parent = requireTask(file, parentId);
    const idx = parent.subtasks.findIndex((t) => t.id === task.id);
    if (idx !== -1) {
      parent.subtasks.splice(idx, 1, ...subtasks);
    }
  } else {
    const idx = file.tasks.findIndex((t) => t.id === task.id);
    if (idx !== -1) {
      file.tasks.splice(idx, 1, ...subtasks);
    }
  }
}

export function deleteTask(file: TaskFile, id: string, opts: DeleteTaskOptions = {}): Task {
  const task = requireTask(file, id);

  if (!opts.force) {
    const dependents = findDependents(file, id);
    if (dependents.length > 0) {
      const depIds = dependents.map((t) => t.id).join(', ');
      throw new Error(`Cannot delete ${id}: depended on by ${depIds}. Use --force to override.`);
    }
  }

  if (opts.keepSubtasks) {
    promoteSubtasks(file, task, task.parent);
  } else {
    const removed = removeTask(file, id);
    if (!removed) {
      throw new Error(`Failed to delete ${id}`);
    }
  }

  removeDepsFromAllTasks(file, id);

  return task;
}

export function addLogEntry(file: TaskFile, id: string, message: string, date?: string): LogEntry {
  const task = requireTask(file, id);
  const entry: LogEntry = { date: date ?? today(), message };
  task.log.push(entry);
  return entry;
}

export interface FilterOptions {
  status?: TaskStatus;
  tag?: string;
  priority?: 'high' | 'medium' | 'low';
  assignee?: string;
  dueBefore?: string;
  dueAfter?: string;
}

export function filterTasks(tasks: Task[], filters: FilterOptions): Task[] {
  return tasks.filter((t) => {
    if (filters.status && t.status !== filters.status) {
      return false;
    }
    if (filters.tag && !t.tags.includes(filters.tag)) {
      return false;
    }
    if (filters.priority && t.priority !== filters.priority) {
      return false;
    }
    if (filters.assignee && t.assignee !== filters.assignee) {
      return false;
    }
    if (filters.dueBefore && (!t.due || t.due > filters.dueBefore)) {
      return false;
    }
    if (filters.dueAfter && (!t.due || t.due < filters.dueAfter)) {
      return false;
    }
    return true;
  });
}

const PRIORITY_WEIGHT: Record<'high' | 'medium' | 'low', number> = {
  high: 1,
  low: 3,
  medium: 2,
};

export function sortTasks(tasks: Task[], sortBy: 'priority' | 'due'): Task[] {
  const sorted = [...tasks];
  if (sortBy === 'priority') {
    sorted.sort((a, b) => {
      const wa = a.priority ? PRIORITY_WEIGHT[a.priority] : 4;
      const wb = b.priority ? PRIORITY_WEIGHT[b.priority] : 4;
      return wa - wb;
    });
  } else if (sortBy === 'due') {
    sorted.sort((a, b) => {
      if (!a.due) {
        return 1;
      }
      if (!b.due) {
        return -1;
      }
      return a.due.localeCompare(b.due);
    });
  }
  return sorted;
}

export function searchTasks(tasks: Task[], query: string): Task[] {
  const q = query.toLowerCase();
  return tasks.filter(
    (t) =>
      t.title.toLowerCase().includes(q) || t.log.some((e) => e.message.toLowerCase().includes(q)),
  );
}

export function getNextActionable(file: TaskFile): Task | undefined {
  const allTasks = flatten(file.tasks);
  return allTasks.find((t) => t.status === 'todo' && unresolvedDeps(file, t).length === 0);
}
