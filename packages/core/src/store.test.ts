import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  findById,
  findDependents,
  flatten,
  load,
  removeDepsFromAllTasks,
  removeTask,
  requireTask,
  save,
  unresolvedDeps,
} from './store.ts';
import type { Task, TaskFile } from './types.ts';
import { TaskNotFoundError } from './errors.ts';

function makeTask(overrides: Partial<Task> & Pick<Task, 'id'>): Task {
  return {
    deps: [],
    log: [],
    status: 'todo',
    subtasks: [],
    tags: [],
    title: 'Task',
    ...overrides,
  };
}

function makeFile(tasks: Task[], title = 'Project'): TaskFile {
  return { tasks, title };
}

// ─── flatten ─────────────────────────────────────────────────────────────────

describe('flatten', () => {
  it('returns empty array for no tasks', () => {
    assert.deepEqual(flatten([]), []);
  });

  it('returns top-level tasks', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ id: 'T2' });
    assert.deepEqual(flatten([t1, t2]), [t1, t2]);
  });

  it('includes direct subtasks after their parent', () => {
    const sub = makeTask({ id: 'T2' });
    const t1 = makeTask({ id: 'T1', subtasks: [sub] });
    assert.deepEqual(flatten([t1]), [t1, sub]);
  });

  it('includes deeply nested subtasks in depth-first order', () => {
    const deep = makeTask({ id: 'T3' });
    const mid = makeTask({ id: 'T2', subtasks: [deep] });
    const top = makeTask({ id: 'T1', subtasks: [mid] });
    assert.deepEqual(
      flatten([top]).map((t) => t.id),
      ['T1', 'T2', 'T3'],
    );
  });

  it('handles multiple root tasks each with subtasks', () => {
    const a2 = makeTask({ id: 'A2' });
    const a1 = makeTask({ id: 'A1', subtasks: [a2] });
    const b2 = makeTask({ id: 'B2' });
    const b1 = makeTask({ id: 'B1', subtasks: [b2] });
    assert.deepEqual(
      flatten([a1, b1]).map((t) => t.id),
      ['A1', 'A2', 'B1', 'B2'],
    );
  });

  it('deduplicates tasks referenced in multiple places', () => {
    const shared = makeTask({ id: 'S1' });
    const a1 = makeTask({ id: 'A1', subtasks: [shared] });
    // Simulate data integrity bug: shared also appears at top level
    const result = flatten([a1, shared]);
    assert.deepEqual(
      result.map((t) => t.id),
      ['A1', 'S1'],
    );
  });
});

// ─── findById ─────────────────────────────────────────────────────────────────

describe('findById', () => {
  it('finds a root-level task by id', () => {
    const t1 = makeTask({ id: 'T1' });
    const file = makeFile([t1]);
    assert.equal(findById(file, 'T1'), t1);
  });

  it('finds a task nested in subtasks', () => {
    const sub = makeTask({ id: 'T2' });
    const t1 = makeTask({ id: 'T1', subtasks: [sub] });
    const file = makeFile([t1]);
    assert.equal(findById(file, 'T2'), sub);
  });

  it('returns undefined when id is not found', () => {
    const file = makeFile([makeTask({ id: 'T1' })]);
    assert.equal(findById(file, 'T99'), undefined);
  });

  it('returns undefined for empty task list', () => {
    assert.equal(findById(makeFile([]), 'T1'), undefined);
  });
});

// ─── requireTask ───────────────────────────────────────────────────────────────

describe('requireTask', () => {
  it('returns the task when found', () => {
    const t1 = makeTask({ id: 'T1' });
    const file = makeFile([t1]);
    assert.equal(requireTask(file, 'T1'), t1);
  });

  it('throws TaskNotFoundError when id is not found', () => {
    const file = makeFile([makeTask({ id: 'T1' })]);
    assert.throws(
      () => requireTask(file, 'T99'),
      (e) => {
        assert.ok(e instanceof TaskNotFoundError);
        assert.equal(e.id, 'T99');
        assert.deepEqual(e.availableIds, ['T1']);
        return true;
      },
    );
  });

  it('includes all available IDs in the error', () => {
    const file = makeFile([makeTask({ id: 'T1' }), makeTask({ id: 'T2' }), makeTask({ id: 'T3' })]);
    assert.throws(
      () => requireTask(file, 'T99'),
      (e) => {
        assert.deepEqual((e as TaskNotFoundError).availableIds, ['T1', 'T2', 'T3']);
        return true;
      },
    );
  });
});

// ─── unresolvedDeps ───────────────────────────────────────────────────────────

describe('unresolvedDeps', () => {
  it('returns empty array when task has no deps', () => {
    const task = makeTask({ id: 'T1' });
    assert.deepEqual(unresolvedDeps(makeFile([task]), task), []);
  });

  it('returns empty array when all deps are done', () => {
    const dep = makeTask({ id: 'T1', status: 'done' });
    const task = makeTask({ deps: ['T1'], id: 'T2' });
    assert.deepEqual(unresolvedDeps(makeFile([dep, task]), task), []);
  });

  it('returns dep id when dep is todo', () => {
    const dep = makeTask({ id: 'T1', status: 'todo' });
    const task = makeTask({ deps: ['T1'], id: 'T2' });
    assert.deepEqual(unresolvedDeps(makeFile([dep, task]), task), ['T1']);
  });

  it('returns dep id when dep is doing', () => {
    const dep = makeTask({ id: 'T1', status: 'doing' });
    const task = makeTask({ deps: ['T1'], id: 'T2' });
    assert.deepEqual(unresolvedDeps(makeFile([dep, task]), task), ['T1']);
  });

  it('returns dep id when dep is blocked', () => {
    const dep = makeTask({ id: 'T1', status: 'blocked' });
    const task = makeTask({ deps: ['T1'], id: 'T2' });
    assert.deepEqual(unresolvedDeps(makeFile([dep, task]), task), ['T1']);
  });

  it('returns dep id when dep does not exist in the file', () => {
    const task = makeTask({ deps: ['T99'], id: 'T1' });
    assert.deepEqual(unresolvedDeps(makeFile([task]), task), ['T99']);
  });

  it('returns only unmet dep ids from a mixed list', () => {
    const done = makeTask({ id: 'T1', status: 'done' });
    const pending = makeTask({ id: 'T2', status: 'todo' });
    const task = makeTask({ deps: ['T1', 'T2'], id: 'T3' });
    assert.deepEqual(unresolvedDeps(makeFile([done, pending, task]), task), ['T2']);
  });

  it('resolves deps from subtasks too', () => {
    const sub = makeTask({ id: 'T2', status: 'done' });
    const parent = makeTask({ id: 'T1', subtasks: [sub] });
    const task = makeTask({ deps: ['T2'], id: 'T3' });
    assert.deepEqual(unresolvedDeps(makeFile([parent, task]), task), []);
  });
});

// ─── removeDepsFromAllTasks

describe('removeDepsFromAllTasks', () => {
  it('removes the deleted id from all task deps', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ deps: ['T1', 'T2'], id: 'T3' });
    const file = makeFile([t1, t2, t3]);
    removeDepsFromAllTasks(file, 'T1');
    assert.deepEqual(t2.deps, []);
    assert.deepEqual(t3.deps, ['T2']);
  });

  it('removes deps from subtasks too', () => {
    const t1 = makeTask({ id: 'T1' });
    const sub = makeTask({ deps: ['T1'], id: 'S1' });
    const parent = makeTask({ id: 'P1', subtasks: [sub] });
    const file = makeFile([t1, parent]);
    removeDepsFromAllTasks(file, 'T1');
    assert.deepEqual(sub.deps, []);
  });
});

// ─── findDependents ───────────────────────────────────────────────────────────

describe('findDependents', () => {
  it('returns empty array when no tasks depend on the id', () => {
    const file = makeFile([makeTask({ id: 'T1' }), makeTask({ id: 'T2' })]);
    assert.deepEqual(findDependents(file, 'T1'), []);
  });

  it('finds tasks that list the id in deps', () => {
    const dep = makeTask({ deps: ['T1'], id: 'T2' });
    const file = makeFile([makeTask({ id: 'T1' }), dep]);
    assert.deepEqual(findDependents(file, 'T1'), [dep]);
  });

  it('finds multiple dependents', () => {
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ deps: ['T1'], id: 'T3' });
    const file = makeFile([makeTask({ id: 'T1' }), t2, t3]);
    assert.deepEqual(findDependents(file, 'T1'), [t2, t3]);
  });

  it('finds dependents in subtasks', () => {
    const sub = makeTask({ deps: ['T1'], id: 'T2' });
    const parent = makeTask({ id: 'T3', subtasks: [sub] });
    const file = makeFile([makeTask({ id: 'T1' }), parent]);
    assert.deepEqual(findDependents(file, 'T1'), [sub]);
  });
});

// ─── removeTask ───────────────────────────────────────────────────────────────

describe('removeTask', () => {
  it('removes a top-level task', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ id: 'T2' });
    const file = makeFile([t1, t2]);
    const removed = removeTask(file, 'T1');
    assert.equal(removed, t1);
    assert.equal(file.tasks.length, 1);
    assert.equal(file.tasks[0]!.id, 'T2');
  });

  it('removes a subtask', () => {
    const sub = makeTask({ id: 'T2' });
    const parent = makeTask({ id: 'T1', subtasks: [sub] });
    const file = makeFile([parent]);
    const removed = removeTask(file, 'T2');
    assert.equal(removed, sub);
    assert.equal(parent.subtasks.length, 0);
  });

  it('removes a deeply nested subtask', () => {
    const deep = makeTask({ id: 'T3' });
    const mid = makeTask({ id: 'T2', subtasks: [deep] });
    const top = makeTask({ id: 'T1', subtasks: [mid] });
    const file = makeFile([top]);
    const removed = removeTask(file, 'T3');
    assert.equal(removed, deep);
    assert.equal(mid.subtasks.length, 0);
  });

  it('returns undefined when task not found', () => {
    const file = makeFile([makeTask({ id: 'T1' })]);
    assert.equal(removeTask(file, 'T99'), undefined);
  });

  it('removes a task with subtasks (cascade)', () => {
    const child = makeTask({ id: 'T2' });
    const parent = makeTask({ id: 'T1', subtasks: [child] });
    const file = makeFile([parent]);
    const removed = removeTask(file, 'T1');
    assert.equal(removed, parent);
    assert.equal(file.tasks.length, 0);
  });
});

// ─── load ─────────────────────────────────────────────────────────────────────

describe('load', () => {
  it('creates a default file when it does not exist', (t) => {
    t.mock.method(fs, 'existsSync', () => false);
    const written: { path: unknown; content: unknown }[] = [];
    t.mock.method(fs, 'writeFileSync', (path: unknown, content: unknown) => {
      written.push({ content, path });
    });
    const file = load('/nonexistent.tk');
    assert.equal(file.title, 'Tasks');
    assert.deepEqual(file.tasks, []);
    assert.equal(written.length, 1);
    assert.equal(written[0]!.path, '/nonexistent.tk');
    assert.ok(typeof written[0]!.content === 'string' && written[0]!.content.includes('## Tasks'));
  });

  it('reads, parses, and returns the TaskFile', (t) => {
    const content = '# My Project\n\n## Tasks\n\n- [ ] **T1** — First task\n';
    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    const file = load('/tasks.tk');
    assert.equal(file.title, 'My Project');
    assert.equal(file.tasks.length, 1);
    assert.equal(file.tasks[0]!.id, 'T1');
    assert.equal(file.tasks[0]!.title, 'First task');
  });
});

// ─── save ─────────────────────────────────────────────────────────────────────

describe('save', () => {
  it('writes serialized content to the given path', (t) => {
    const written: { path: unknown; content: unknown }[] = [];
    t.mock.method(fs, 'writeFileSync', (path: unknown, content: unknown) => {
      written.push({ content, path });
    });
    const file: TaskFile = {
      tasks: [makeTask({ id: 'T1', title: 'First task' })],
      title: 'My Project',
    };
    save('/tasks.tk', file);
    assert.equal(written.length, 1);
    const { path, content } = written[0]!;
    assert.equal(path, '/tasks.tk');
    assert.ok(typeof content === 'string' && content.includes('My Project'));
    assert.ok(typeof content === 'string' && content.includes('T1'));
  });
});
