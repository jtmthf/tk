import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { exportToCSV, exportToJSON } from './export.ts';
import { createTask } from './operations.ts';
import type { TaskFile } from './types.ts';

function emptyFile(): TaskFile {
  return { tasks: [], title: 'Tasks' };
}

describe('exportToCSV', () => {
  it('exports header only for empty task list', () => {
    const csv = exportToCSV([]);
    assert.strictEqual(
      csv.trim(),
      'id,title,status,deps,tags,priority,due,assignee,blocked,canceled,parent,log',
    );
  });

  it('exports tasks with all fields', () => {
    const file = emptyFile();
    createTask(file, 'Task A', {
      assignee: 'alice',
      due: '2026-06-01',
      priority: 'high',
      tags: ['backend'],
    });
    const csv = exportToCSV(file.tasks);
    assert.ok(csv.includes('T1'));
    assert.ok(csv.includes('Task A'));
    assert.ok(csv.includes('backend'));
    assert.ok(csv.includes('high'));
    assert.ok(csv.includes('2026-06-01'));
    assert.ok(csv.includes('alice'));
    assert.ok(csv.includes('[]')); // Deps
    assert.ok(csv.includes('[]')); // Log
  });

  it('exports subtasks as separate rows with parent', () => {
    const file = emptyFile();
    const parent = createTask(file, 'Parent');
    createTask(file, 'Child', { parent: parent.id });
    const csv = exportToCSV(file.tasks);
    const lines = csv.trim().split('\n');
    assert.strictEqual(lines.length, 3); // Header + 2 tasks
    assert.ok(csv.includes('T2'));
    assert.ok(csv.includes('T1')); // Parent ID in row
  });

  it('escapes commas in titles', () => {
    const file = emptyFile();
    createTask(file, 'Task, with comma');
    const csv = exportToCSV(file.tasks);
    assert.ok(csv.includes('"Task, with comma"'));
  });

  it('escapes quotes in titles', () => {
    const file = emptyFile();
    createTask(file, 'Task "quoted"');
    const csv = exportToCSV(file.tasks);
    assert.ok(csv.includes('"Task ""quoted"""'));
  });
});

describe('exportToJSON', () => {
  it('exports flat array when no title given', () => {
    const file = emptyFile();
    createTask(file, 'Task A');
    const json = exportToJSON(file.tasks);
    const parsed = JSON.parse(json);
    assert.ok(Array.isArray(parsed));
    assert.strictEqual(parsed[0].id, 'T1');
  });

  it('exports TaskFile structure when title given', () => {
    const file = emptyFile();
    createTask(file, 'Task A');
    const json = exportToJSON(file.tasks, 'My Project');
    const parsed = JSON.parse(json);
    assert.strictEqual(parsed.title, 'My Project');
    assert.ok(Array.isArray(parsed.tasks));
    assert.strictEqual(parsed.tasks[0].id, 'T1');
  });

  it('includes subtasks in flat array', () => {
    const file = emptyFile();
    const parent = createTask(file, 'Parent');
    createTask(file, 'Child', { parent: parent.id });
    const json = exportToJSON(file.tasks);
    const parsed = JSON.parse(json);
    assert.strictEqual(parsed.length, 2);
    assert.strictEqual(parsed[1].parent, 'T1');
  });
});
