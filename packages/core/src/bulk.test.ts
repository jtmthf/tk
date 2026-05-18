import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bulkUpdateTasks } from './bulk.ts';
import { createTask } from './operations.ts';
import type { TaskFile } from './types.ts';

function emptyFile(): TaskFile {
  return { tasks: [], title: 'Tasks' };
}

describe('bulkUpdateTasks', () => {
  it('starts multiple tasks', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B');
    createTask(file, 'C');
    const tasks = bulkUpdateTasks(file, { ids: ['T1', 'T2', 'T3'], status: 'doing' });
    assert.strictEqual(tasks.length, 3);
    assert.strictEqual(tasks[0]!.status, 'doing');
    assert.strictEqual(tasks[1]!.status, 'doing');
    assert.strictEqual(tasks[2]!.status, 'doing');
  });

  it('completes multiple tasks with custom message', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B');
    const tasks = bulkUpdateTasks(file, { ids: ['T1', 'T2'], message: 'shipped', status: 'done' });
    assert.strictEqual(tasks[0]!.status, 'done');
    assert.ok(tasks[0]!.log.some((e) => e.message === 'shipped'));
    assert.ok(tasks[1]!.log.some((e) => e.message === 'shipped'));
  });

  it('blocks multiple tasks with same reason', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B');
    const tasks = bulkUpdateTasks(file, {
      ids: ['T1', 'T2'],
      reason: 'waiting on API',
      status: 'blocked',
    });
    assert.strictEqual(tasks[0]!.status, 'blocked');
    assert.strictEqual(tasks[0]!.blocked, 'waiting on API');
    assert.strictEqual(tasks[1]!.status, 'blocked');
    assert.strictEqual(tasks[1]!.blocked, 'waiting on API');
  });

  it('cancels multiple tasks with optional reason', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B');
    const tasks = bulkUpdateTasks(file, {
      ids: ['T1', 'T2'],
      reason: 'out of scope',
      status: 'cancelled',
    });
    assert.strictEqual(tasks[0]!.status, 'cancelled');
    assert.strictEqual(tasks[0]!.cancelReason, 'out of scope');
    assert.strictEqual(tasks[1]!.status, 'cancelled');
  });

  it('marks multiple tasks for review', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B');
    const tasks = bulkUpdateTasks(file, { ids: ['T1', 'T2'], status: 'needs-review' });
    assert.strictEqual(tasks[0]!.status, 'needs-review');
    assert.strictEqual(tasks[1]!.status, 'needs-review');
  });

  it('unblocks multiple tasks', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B');
    bulkUpdateTasks(file, { ids: ['T1', 'T2'], reason: 'stuck', status: 'blocked' });
    const tasks = bulkUpdateTasks(file, { ids: ['T1', 'T2'], unblock: true });
    assert.strictEqual(tasks[0]!.status, 'todo');
    assert.strictEqual(tasks[1]!.status, 'todo');
    assert.strictEqual(tasks[0]!.blocked, undefined);
  });

  it('adds tags to multiple tasks', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B');
    const tasks = bulkUpdateTasks(file, { addTags: ['backend', 'urgent'], ids: ['T1', 'T2'] });
    assert.deepStrictEqual(tasks[0]!.tags, ['backend', 'urgent']);
    assert.deepStrictEqual(tasks[1]!.tags, ['backend', 'urgent']);
  });

  it('removes tags from multiple tasks', () => {
    const file = emptyFile();
    createTask(file, 'A', { tags: ['frontend', 'bug'] });
    createTask(file, 'B', { tags: ['frontend', 'feature'] });
    const tasks = bulkUpdateTasks(file, { ids: ['T1', 'T2'], removeTags: ['frontend'] });
    assert.deepStrictEqual(tasks[0]!.tags, ['bug']);
    assert.deepStrictEqual(tasks[1]!.tags, ['feature']);
  });

  it('sets priority on multiple tasks', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B');
    const tasks = bulkUpdateTasks(file, { ids: ['T1', 'T2'], priority: 'high' });
    assert.strictEqual(tasks[0]!.priority, 'high');
    assert.strictEqual(tasks[1]!.priority, 'high');
  });

  it('clears priority on multiple tasks', () => {
    const file = emptyFile();
    createTask(file, 'A', { priority: 'high' });
    createTask(file, 'B', { priority: 'low' });
    const tasks = bulkUpdateTasks(file, { ids: ['T1', 'T2'], priority: null });
    assert.strictEqual(tasks[0]!.priority, undefined);
    assert.strictEqual(tasks[1]!.priority, undefined);
  });

  it('adds log entry to multiple tasks', () => {
    const file = emptyFile();
    createTask(file, 'A');
    createTask(file, 'B');
    const tasks = bulkUpdateTasks(file, { ids: ['T1', 'T2'], logMessage: 'synced with team' });
    assert.ok(tasks[0]!.log.some((e) => e.message === 'synced with team'));
    assert.ok(tasks[1]!.log.some((e) => e.message === 'synced with team'));
  });

  it('applies status and metadata in one call', () => {
    const file = emptyFile();
    createTask(file, 'A');
    const tasks = bulkUpdateTasks(file, {
      addTags: ['backend'],
      ids: ['T1'],
      logMessage: 'started',
      status: 'doing',
    });
    assert.strictEqual(tasks[0]!.status, 'doing');
    assert.deepStrictEqual(tasks[0]!.tags, ['backend']);
    assert.ok(tasks[0]!.log.some((e) => e.message === 'started'));
  });

  it('throws when conflicting status flags', () => {
    const file = emptyFile();
    createTask(file, 'A');
    assert.throws(
      () => bulkUpdateTasks(file, { ids: ['T1'], status: 'doing', unblock: true }),
      /Only one status/,
    );
  });

  it('throws when blocking without reason', () => {
    const file = emptyFile();
    createTask(file, 'A');
    assert.throws(
      () => bulkUpdateTasks(file, { ids: ['T1'], status: 'blocked' }),
      /Reason is required/,
    );
  });

  it('throws when any ID does not exist', () => {
    const file = emptyFile();
    createTask(file, 'A');
    assert.throws(() => bulkUpdateTasks(file, { ids: ['T1', 'T99'], status: 'doing' }), /T99/);
  });
});
