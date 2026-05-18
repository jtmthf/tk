import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addLogEntry,
  blockTask,
  cancelTask,
  completeTask,
  createTask,
  deleteTask,
  editTask,
  filterTasks,
  getNextActionable,
  markForReview,
  searchTasks,
  sortTasks,
  startTask,
  unblockTask,
} from './operations.ts';
import { findById } from './store.ts';
import type { TaskFile } from './types.ts';

function emptyFile(): TaskFile {
  return { tasks: [], title: 'Tasks' };
}

describe('createTask', () => {
  it('creates a task with auto-generated ID', () => {
    const file = emptyFile();
    const task = createTask(file, 'Test task');
    assert.strictEqual(task.id, 'T1');
    assert.strictEqual(task.title, 'Test task');
    assert.strictEqual(task.status, 'todo');
    assert.deepStrictEqual(task.deps, []);
    assert.deepStrictEqual(task.tags, []);
    assert.deepStrictEqual(task.log, []);
    assert.deepStrictEqual(task.subtasks, []);
  });

  it('increments IDs sequentially', () => {
    const file = emptyFile();
    createTask(file, 'First');
    const second = createTask(file, 'Second');
    assert.strictEqual(second.id, 'T2');
  });

  it('accepts optional fields', () => {
    const file = emptyFile();
    const task = createTask(file, 'Complex', {
      assignee: 'alice',
      deps: ['T0'],
      due: '2026-06-01',
      priority: 'high',
      tags: ['bug', 'urgent'],
    });
    assert.deepStrictEqual(task.deps, ['T0']);
    assert.deepStrictEqual(task.tags, ['bug', 'urgent']);
    assert.strictEqual(task.priority, 'high');
    assert.strictEqual(task.due, '2026-06-01');
    assert.strictEqual(task.assignee, 'alice');
  });

  it('attaches to parent when specified', () => {
    const file = emptyFile();
    const parent = createTask(file, 'Parent');
    const child = createTask(file, 'Child', { parent: parent.id });
    assert.strictEqual(child.parent, parent.id);
    assert.strictEqual(parent.subtasks.length, 1);
    assert.strictEqual(parent.subtasks[0]!.id, child.id);
  });

  it('throws for invalid parent', () => {
    const file = emptyFile();
    assert.throws(() => createTask(file, 'Orphan', { parent: 'T99' }));
  });
});

describe('status transitions', () => {
  function makeTask(): TaskFile {
    const file = emptyFile();
    createTask(file, 'Task');
    return file;
  }

  it('startTask sets status to doing and logs', () => {
    const file = makeTask();
    const task = startTask(file, 'T1', { date: '2026-01-01' });
    assert.strictEqual(task.status, 'doing');
    assert.strictEqual(task.log.length, 1);
    assert.strictEqual(task.log[0]!.status, 'doing');
  });

  it('completeTask sets status to done and logs', () => {
    const file = makeTask();
    const task = completeTask(file, 'T1', { date: '2026-01-01', message: 'completed!' });
    assert.strictEqual(task.status, 'done');
    assert.strictEqual(task.log[0]!.message, 'completed!');
  });

  it('blockTask sets status and stores reason', () => {
    const file = makeTask();
    const task = blockTask(file, 'T1', 'waiting on API', { date: '2026-01-01' });
    assert.strictEqual(task.status, 'blocked');
    assert.strictEqual(task.blocked, 'waiting on API');
    assert.strictEqual(task.log[0]!.message, 'blocked: waiting on API');
  });

  it('cancelTask sets status and optional reason', () => {
    const file = makeTask();
    const task = cancelTask(file, 'T1', 'no longer needed', { date: '2026-01-01' });
    assert.strictEqual(task.status, 'cancelled');
    assert.strictEqual(task.cancelReason, 'no longer needed');
    assert.strictEqual(task.log[0]!.message, 'cancelled: no longer needed');
  });

  it('cancelTask without reason works', () => {
    const file = makeTask();
    const task = cancelTask(file, 'T1');
    assert.strictEqual(task.status, 'cancelled');
    assert.strictEqual(task.cancelReason, undefined);
  });

  it('markForReview sets status and logs', () => {
    const file = makeTask();
    const task = markForReview(file, 'T1', { date: '2026-01-01' });
    assert.strictEqual(task.status, 'needs-review');
    assert.strictEqual(task.log[0]!.status, 'needs-review');
  });

  it('unblockTask restores previous status from log', () => {
    const file = makeTask();
    startTask(file, 'T1', { date: '2026-01-01' });
    blockTask(file, 'T1', 'stuck', { date: '2026-01-02' });
    const task = unblockTask(file, 'T1', { date: '2026-01-03' });
    assert.strictEqual(task.status, 'doing');
    assert.strictEqual(task.blocked, undefined);
    assert.strictEqual(task.log.length, 3);
  });

  it('unblockTask restores to todo when no prior status', () => {
    const file = makeTask();
    blockTask(file, 'T1', 'stuck', { date: '2026-01-01' });
    const task = unblockTask(file, 'T1');
    assert.strictEqual(task.status, 'todo');
  });
});

describe('editTask', () => {
  function makeTask(): TaskFile {
    const file = emptyFile();
    createTask(file, 'Task', { deps: ['T0'] });
    return file;
  }

  it('changes title', () => {
    const file = makeTask();
    editTask(file, 'T1', { title: 'New title' });
    assert.strictEqual(findById(file, 'T1')!.title, 'New title');
  });

  it('replaces deps', () => {
    const file = makeTask();
    editTask(file, 'T1', { deps: ['T2', 'T3'] });
    assert.deepStrictEqual(findById(file, 'T1')!.deps, ['T2', 'T3']);
  });

  it('adds and removes deps', () => {
    const file = makeTask();
    editTask(file, 'T1', { addDeps: ['T2'], removeDeps: ['T0'] });
    assert.deepStrictEqual(findById(file, 'T1')!.deps, ['T2']);
  });

  it('replaces tags', () => {
    const file = makeTask();
    createTask(file, 'Task 2', { tags: ['old'] });
    editTask(file, 'T2', { tags: ['new'] });
    assert.deepStrictEqual(findById(file, 'T2')!.tags, ['new']);
  });

  it('sets and clears priority', () => {
    const file = makeTask();
    editTask(file, 'T1', { priority: 'high' });
    assert.strictEqual(findById(file, 'T1')!.priority, 'high');
    editTask(file, 'T1', { priority: null });
    assert.strictEqual(findById(file, 'T1')!.priority, undefined);
  });

  it('auto-blocks doing task when unmet deps added', () => {
    const file = emptyFile();
    createTask(file, 'Dep');
    createTask(file, 'Task', { deps: [] });
    startTask(file, 'T2', { date: '2026-01-01' });
    editTask(file, 'T2', { addDeps: ['T1'] }, { date: '2026-01-02' });
    const task = findById(file, 'T2')!;
    assert.strictEqual(task.status, 'blocked');
    assert.ok(task.blocked!.includes('T1'));
  });
});

describe('deleteTask', () => {
  it('removes task and returns it', () => {
    const file = emptyFile();
    createTask(file, 'Task');
    const task = deleteTask(file, 'T1');
    assert.strictEqual(task.id, 'T1');
    assert.strictEqual(findById(file, 'T1'), undefined);
  });

  it('removes deps references', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B', { deps: ['T1'] });
    deleteTask(file, 'T1', { force: true });
    assert.deepStrictEqual(findById(file, 'T2')!.deps, []);
  });

  it('fails when task has dependents', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B', { deps: ['T1'] });
    assert.throws(() => deleteTask(file, 'T1'));
  });

  it('allows force delete with dependents', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B', { deps: ['T1'] });
    const task = deleteTask(file, 'T1', { force: true });
    assert.strictEqual(task.id, 'T1');
    assert.strictEqual(findById(file, 'T1'), undefined);
  });

  it('promotes subtasks when keepSubtasks', () => {
    const file = emptyFile();
    const parent = createTask(file, 'Parent');
    createTask(file, 'Child', { parent: parent.id });
    deleteTask(file, 'T1', { keepSubtasks: true });
    assert.strictEqual(file.tasks.length, 1);
    assert.strictEqual(file.tasks[0]!.id, 'T2');
    assert.strictEqual(file.tasks[0]!.parent, undefined);
  });
});

describe('addLogEntry', () => {
  it('appends log entry', () => {
    const file = emptyFile();
    createTask(file, 'Task');
    const entry = addLogEntry(file, 'T1', 'note', '2026-01-01');
    assert.strictEqual(entry.message, 'note');
    assert.strictEqual(entry.date, '2026-01-01');
    assert.strictEqual(findById(file, 'T1')!.log.length, 1);
  });
});

describe('filterTasks', () => {
  it('filters by status', () => {
    const t1: any = { status: 'todo' };
    const t2: any = { status: 'done' };
    const result = filterTasks([t1, t2], { status: 'todo' });
    assert.deepStrictEqual(result, [t1]);
  });

  it('filters by tag', () => {
    const t1: any = { tags: ['bug'] };
    const t2: any = { tags: ['feature'] };
    const result = filterTasks([t1, t2], { tag: 'bug' });
    assert.deepStrictEqual(result, [t1]);
  });

  it('filters by priority', () => {
    const t1: any = { priority: 'high' };
    const t2: any = { priority: 'low' };
    const result = filterTasks([t1, t2], { priority: 'high' });
    assert.deepStrictEqual(result, [t1]);
  });
});

describe('sortTasks', () => {
  it('sorts by priority', () => {
    const tasks: any = [{ priority: 'low' }, { priority: 'high' }, {}, { priority: 'medium' }];
    const result = sortTasks(tasks, 'priority');
    assert.deepStrictEqual(
      result.map((t) => t.priority),
      ['high', 'medium', 'low', undefined],
    );
  });

  it('sorts by due date', () => {
    const tasks: any = [{ due: '2026-03-01' }, { due: '2026-01-01' }, {}];
    const result = sortTasks(tasks, 'due');
    assert.deepStrictEqual(
      result.map((t) => t.due),
      ['2026-01-01', '2026-03-01', undefined],
    );
  });
});

describe('searchTasks', () => {
  it('finds matches in title', () => {
    const t1: any = { log: [], title: 'Hello world' };
    const t2: any = { log: [], title: 'Goodbye' };
    const result = searchTasks([t1, t2], 'hello');
    assert.deepStrictEqual(result, [t1]);
  });

  it('finds matches in log', () => {
    const t1: any = { log: [{ message: 'debug info' }], title: 'Task' };
    const t2: any = { log: [{ message: 'other' }], title: 'Task 2' };
    const result = searchTasks([t1, t2], 'debug');
    assert.deepStrictEqual(result, [t1]);
  });
});

describe('getNextActionable', () => {
  it('returns first todo with no unresolved deps', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B');
    completeTask(file, 'T1', { date: '2026-01-01' });
    const next = getNextActionable(file);
    assert.ok(next);
    assert.strictEqual(next.id, 'T2');
  });

  it('returns undefined when no actionable tasks', () => {
    const file = emptyFile();
    createTask(file, 'A');
    completeTask(file, 'T1', { date: '2026-01-01' });
    assert.strictEqual(getNextActionable(file), undefined);
  });
});
