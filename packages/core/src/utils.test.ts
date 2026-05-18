import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { today, csvList, dedup, nextId, inferPreviousStatus } from './utils.ts'
import type { Task } from './types.ts'

describe('today', () => {
  it('returns ISO date string', () => {
    const result = today()
    assert.match(result, /^\d{4}-\d{2}-\d{2}$/)
  })

  it('respects override', () => {
    assert.strictEqual(today('2026-05-01'), '2026-05-01')
  })
})

describe('csvList', () => {
  it('splits comma-separated values', () => {
    assert.deepStrictEqual(csvList('a,b,c'), ['a', 'b', 'c'])
  })

  it('trims whitespace', () => {
    assert.deepStrictEqual(csvList(' a , b , c '), ['a', 'b', 'c'])
  })

  it('filters empty strings', () => {
    assert.deepStrictEqual(csvList('a,,b'), ['a', 'b'])
  })
})

describe('dedup', () => {
  it('removes duplicates', () => {
    assert.deepStrictEqual(dedup(['a', 'b', 'a']), ['a', 'b'])
  })
})

describe('nextId', () => {
  it('starts at T1 for empty tasks', () => {
    assert.strictEqual(nextId([]), 'T1')
  })

  it('increments from existing ids', () => {
    const tasks: Task[] = [{ id: 'T1', title: 't', status: 'todo', deps: [], tags: [], log: [], subtasks: [] }]
    assert.strictEqual(nextId(tasks), 'T2')
  })

  it('finds max numeric suffix', () => {
    const tasks: Task[] = [
      { id: 'T1', title: 't', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
      { id: 'T5', title: 't', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
      { id: 'T2', title: 't', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
    ]
    assert.strictEqual(nextId(tasks), 'T6')
  })
})

describe('inferPreviousStatus', () => {
  it('returns todo for empty log', () => {
    const task: Task = { id: 'T1', title: 't', status: 'blocked', deps: [], tags: [], log: [], subtasks: [] }
    assert.strictEqual(inferPreviousStatus(task), 'todo')
  })

  it('infers doing before block', () => {
    const task: Task = {
      id: 'T1', title: 't', status: 'blocked', deps: [], tags: [],
      log: [
        { date: '2026-01-01', message: 'started', status: 'doing' },
        { date: '2026-01-02', message: 'blocked', status: 'blocked' },
      ],
      subtasks: []
    }
    assert.strictEqual(inferPreviousStatus(task), 'doing')
  })
})
