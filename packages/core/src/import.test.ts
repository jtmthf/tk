import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { importFromCSV, importFromJSON, mergeTasks } from './import.ts';
import { createTask } from './operations.ts';
import { exportToCSV } from './export.ts';
import { findById } from './store.ts';
import type { TaskFile } from './types.ts';

function emptyFile(): TaskFile {
  return { tasks: [], title: 'Tasks' };
}

describe('importFromCSV', () => {
  it('parses valid CSV with all columns', () => {
    const csv = `id,title,status,deps,tags,priority,due,assignee,blocked,canceled,parent,log
T1,Task A,todo,[],[],high,2026-06-01,alice,,,[],[]
T2,Task B,doing,[],[],,,,,,,[]`;
    const tasks = importFromCSV(csv);
    assert.strictEqual(tasks.length, 2);
    assert.strictEqual(tasks[0]!.id, 'T1');
    assert.strictEqual(tasks[0]!.title, 'Task A');
    assert.strictEqual(tasks[0]!.status, 'todo');
    assert.strictEqual(tasks[0]!.priority, 'high');
    assert.strictEqual(tasks[0]!.due, '2026-06-01');
    assert.strictEqual(tasks[0]!.assignee, 'alice');
    assert.strictEqual(tasks[1]!.id, 'T2');
    assert.strictEqual(tasks[1]!.status, 'doing');
  });

  it('parses CSV with JSON arrays in cells', () => {
    // JSON arrays containing quotes must be properly CSV-escaped (quotes doubled, cell wrapped)
    const csv = `id,title,status,deps,tags,priority,due,assignee,blocked,canceled,parent,log
T1,Task A,todo,"[""T2""]","[""backend""]",,,,,,,[]`;
    const tasks = importFromCSV(csv);
    assert.deepStrictEqual(tasks[0]!.deps, ['T2']);
    assert.deepStrictEqual(tasks[0]!.tags, ['backend']);
  });

  it('handles empty CSV', () => {
    const tasks = importFromCSV(
      'id,title,status,deps,tags,priority,due,assignee,blocked,canceled,parent,log',
    );
    assert.strictEqual(tasks.length, 0);
  });

  it('round-trips exported CSV', () => {
    const file = emptyFile();
    createTask(file, 'Task A', { priority: 'high', tags: ['backend'] });
    const csv = exportToCSV(file.tasks);
    const tasks = importFromCSV(csv);
    assert.strictEqual(tasks.length, 1);
    assert.strictEqual(tasks[0]!.title, 'Task A');
    assert.deepStrictEqual(tasks[0]!.tags, ['backend']);
    assert.strictEqual(tasks[0]!.priority, 'high');
  });
});

describe('importFromJSON', () => {
  it('accepts TaskFile shape', () => {
    const json = JSON.stringify({
      tasks: [
        { deps: [], id: 'T1', log: [], status: 'todo', subtasks: [], tags: [], title: 'Task A' },
      ],
      title: 'My Project',
    });
    const result = importFromJSON(json);
    assert.strictEqual(result.title, 'My Project');
    assert.strictEqual(result.tasks.length, 1);
    assert.strictEqual(result.tasks[0]!.id, 'T1');
  });

  it('accepts flat array', () => {
    const json = JSON.stringify([
      { deps: [], id: 'T1', log: [], status: 'todo', subtasks: [], tags: [], title: 'Task A' },
    ]);
    const result = importFromJSON(json);
    assert.strictEqual(result.title, undefined);
    assert.strictEqual(result.tasks.length, 1);
  });

  it('throws for invalid JSON', () => {
    assert.throws(() => importFromJSON('"not an object"'), /must be a TaskFile/);
  });
});

describe('mergeTasks', () => {
  it('creates new tasks', () => {
    const file = emptyFile();
    const result = mergeTasks(file, [
      { deps: [], id: 'T1', log: [], status: 'todo', subtasks: [], tags: [], title: 'New Task' },
    ]);
    assert.strictEqual(result.created, 1);
    assert.strictEqual(result.updated, 0);
    assert.strictEqual(findById(file, 'T1')!.title, 'New Task');
  });

  it('updates existing tasks by ID', () => {
    const file = emptyFile();
    createTask(file, 'Old Title', { tags: ['old'] });
    const result = mergeTasks(file, [
      {
        deps: [],
        id: 'T1',
        log: [],
        status: 'done',
        subtasks: [],
        tags: ['new'],
        title: 'New Title',
      },
    ]);
    assert.strictEqual(result.created, 0);
    assert.strictEqual(result.updated, 1);
    assert.strictEqual(findById(file, 'T1')!.title, 'New Title');
    assert.deepStrictEqual(findById(file, 'T1')!.tags, ['new']);
  });

  it('warns on missing parent', () => {
    const file = emptyFile();
    const result = mergeTasks(file, [
      {
        deps: [],
        id: 'T1',
        log: [],
        parent: 'T99',
        status: 'todo',
        subtasks: [],
        tags: [],
        title: 'Orphan',
      },
    ]);
    assert.ok(result.warnings.some((w) => w.includes('T99')));
  });

  it('handles parent references', () => {
    const file = emptyFile();
    const result = mergeTasks(file, [
      { deps: [], id: 'T1', log: [], status: 'todo', subtasks: [], tags: [], title: 'Parent' },
      {
        deps: [],
        id: 'T2',
        log: [],
        parent: 'T1',
        status: 'todo',
        subtasks: [],
        tags: [],
        title: 'Child',
      },
    ]);
    assert.strictEqual(result.created, 2);
    const parent = findById(file, 'T1')!;
    assert.strictEqual(parent.subtasks.length, 1);
    assert.strictEqual(parent.subtasks[0]!.id, 'T2');
  });
});

describe('createTask with explicit id', () => {
  it('creates task with explicit ID', () => {
    const file = emptyFile();
    const task = createTask(file, 'Custom ID', { id: 'T99' });
    assert.strictEqual(task.id, 'T99');
    assert.strictEqual(findById(file, 'T99')!.title, 'Custom ID');
  });

  it('rejects duplicate explicit ID', () => {
    const file = emptyFile();
    createTask(file, 'First', { id: 'T99' });
    assert.throws(() => createTask(file, 'Second', { id: 'T99' }), /already exists/);
  });
});
