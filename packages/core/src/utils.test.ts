import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { csvList, dedup, inferPreviousStatus, nextId, today } from './utils.ts';
import type { Task } from './types.ts';

describe('today', () => {
  it('returns ISO date string', () => {
    const result = today();
    assert.match(result, /^\d{4}-\d{2}-\d{2}$/);
  });

  it('respects override', () => {
    assert.strictEqual(today('2026-05-01'), '2026-05-01');
  });
});

describe('csvList', () => {
  it('splits comma-separated values', () => {
    assert.deepStrictEqual(csvList('a,b,c'), ['a', 'b', 'c']);
  });

  it('trims whitespace', () => {
    assert.deepStrictEqual(csvList(' a , b , c '), ['a', 'b', 'c']);
  });

  it('filters empty strings', () => {
    assert.deepStrictEqual(csvList('a,,b'), ['a', 'b']);
  });
});

describe('dedup', () => {
  it('removes duplicates', () => {
    assert.deepStrictEqual(dedup(['a', 'b', 'a']), ['a', 'b']);
  });
});

describe('nextId', () => {
  it('starts at T1 for empty tasks', () => {
    assert.strictEqual(nextId([]), 'T1');
  });

  it('increments from existing ids', () => {
    const tasks: Task[] = [
      { deps: [], id: 'T1', log: [], status: 'todo', subtasks: [], tags: [], title: 't' },
    ];
    assert.strictEqual(nextId(tasks), 'T2');
  });

  it('finds max numeric suffix', () => {
    const tasks: Task[] = [
      { deps: [], id: 'T1', log: [], status: 'todo', subtasks: [], tags: [], title: 't' },
      { deps: [], id: 'T5', log: [], status: 'todo', subtasks: [], tags: [], title: 't' },
      { deps: [], id: 'T2', log: [], status: 'todo', subtasks: [], tags: [], title: 't' },
    ];
    assert.strictEqual(nextId(tasks), 'T6');
  });
});

describe('inferPreviousStatus', () => {
  it('returns todo for empty log', () => {
    const task: Task = {
      deps: [],
      id: 'T1',
      log: [],
      status: 'blocked',
      subtasks: [],
      tags: [],
      title: 't',
    };
    assert.strictEqual(inferPreviousStatus(task), 'todo');
  });

  it('infers doing before block', () => {
    const task: Task = {
      deps: [],
      id: 'T1',
      log: [
        { date: '2026-01-01', message: 'started', status: 'doing' },
        { date: '2026-01-02', message: 'blocked', status: 'blocked' },
      ],
      status: 'blocked',
      subtasks: [],
      tags: [],
      title: 't',
    };
    assert.strictEqual(inferPreviousStatus(task), 'doing');
  });
});
