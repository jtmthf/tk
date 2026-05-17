import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { flatten, findById, unresolvedDeps, load, save } from './store.js'
import type { Task, TaskFile } from './types.js'

function makeTask(overrides: Partial<Task> & Pick<Task, 'id'>): Task {
  return {
    title: 'Task',
    status: 'todo',
    deps: [],
    tags: [],
    log: [],
    subtasks: [],
    ...overrides,
  }
}

function makeFile(tasks: Task[], title = 'Project'): TaskFile {
  return { title, tasks }
}

// ─── flatten ─────────────────────────────────────────────────────────────────

describe('flatten', () => {
  it('returns empty array for no tasks', () => {
    assert.deepEqual(flatten([]), [])
  })

  it('returns top-level tasks', () => {
    const t1 = makeTask({ id: 'T1' })
    const t2 = makeTask({ id: 'T2' })
    assert.deepEqual(flatten([t1, t2]), [t1, t2])
  })

  it('includes direct subtasks after their parent', () => {
    const sub = makeTask({ id: 'T2' })
    const t1 = makeTask({ id: 'T1', subtasks: [sub] })
    assert.deepEqual(flatten([t1]), [t1, sub])
  })

  it('includes deeply nested subtasks in depth-first order', () => {
    const deep = makeTask({ id: 'T3' })
    const mid = makeTask({ id: 'T2', subtasks: [deep] })
    const top = makeTask({ id: 'T1', subtasks: [mid] })
    assert.deepEqual(
      flatten([top]).map((t) => t.id),
      ['T1', 'T2', 'T3'],
    )
  })

  it('handles multiple root tasks each with subtasks', () => {
    const a2 = makeTask({ id: 'A2' })
    const a1 = makeTask({ id: 'A1', subtasks: [a2] })
    const b2 = makeTask({ id: 'B2' })
    const b1 = makeTask({ id: 'B1', subtasks: [b2] })
    assert.deepEqual(
      flatten([a1, b1]).map((t) => t.id),
      ['A1', 'A2', 'B1', 'B2'],
    )
  })
})

// ─── findById ─────────────────────────────────────────────────────────────────

describe('findById', () => {
  it('finds a root-level task by id', () => {
    const t1 = makeTask({ id: 'T1' })
    const file = makeFile([t1])
    assert.equal(findById(file, 'T1'), t1)
  })

  it('finds a task nested in subtasks', () => {
    const sub = makeTask({ id: 'T2' })
    const t1 = makeTask({ id: 'T1', subtasks: [sub] })
    const file = makeFile([t1])
    assert.equal(findById(file, 'T2'), sub)
  })

  it('returns undefined when id is not found', () => {
    const file = makeFile([makeTask({ id: 'T1' })])
    assert.equal(findById(file, 'T99'), undefined)
  })

  it('returns undefined for empty task list', () => {
    assert.equal(findById(makeFile([]), 'T1'), undefined)
  })
})

// ─── unresolvedDeps ───────────────────────────────────────────────────────────

describe('unresolvedDeps', () => {
  it('returns empty array when task has no deps', () => {
    const task = makeTask({ id: 'T1' })
    assert.deepEqual(unresolvedDeps(makeFile([task]), task), [])
  })

  it('returns empty array when all deps are done', () => {
    const dep = makeTask({ id: 'T1', status: 'done' })
    const task = makeTask({ id: 'T2', deps: ['T1'] })
    assert.deepEqual(unresolvedDeps(makeFile([dep, task]), task), [])
  })

  it('returns dep id when dep is todo', () => {
    const dep = makeTask({ id: 'T1', status: 'todo' })
    const task = makeTask({ id: 'T2', deps: ['T1'] })
    assert.deepEqual(unresolvedDeps(makeFile([dep, task]), task), ['T1'])
  })

  it('returns dep id when dep is doing', () => {
    const dep = makeTask({ id: 'T1', status: 'doing' })
    const task = makeTask({ id: 'T2', deps: ['T1'] })
    assert.deepEqual(unresolvedDeps(makeFile([dep, task]), task), ['T1'])
  })

  it('returns dep id when dep is blocked', () => {
    const dep = makeTask({ id: 'T1', status: 'blocked' })
    const task = makeTask({ id: 'T2', deps: ['T1'] })
    assert.deepEqual(unresolvedDeps(makeFile([dep, task]), task), ['T1'])
  })

  it('returns dep id when dep does not exist in the file', () => {
    const task = makeTask({ id: 'T1', deps: ['T99'] })
    assert.deepEqual(unresolvedDeps(makeFile([task]), task), ['T99'])
  })

  it('returns only unmet dep ids from a mixed list', () => {
    const done = makeTask({ id: 'T1', status: 'done' })
    const pending = makeTask({ id: 'T2', status: 'todo' })
    const task = makeTask({ id: 'T3', deps: ['T1', 'T2'] })
    assert.deepEqual(unresolvedDeps(makeFile([done, pending, task]), task), [
      'T2',
    ])
  })

  it('resolves deps from subtasks too', () => {
    const sub = makeTask({ id: 'T2', status: 'done' })
    const parent = makeTask({ id: 'T1', subtasks: [sub] })
    const task = makeTask({ id: 'T3', deps: ['T2'] })
    assert.deepEqual(unresolvedDeps(makeFile([parent, task]), task), [])
  })
})

// ─── load ─────────────────────────────────────────────────────────────────────

describe('load', () => {
  it('throws when the file does not exist', (t) => {
    t.mock.method(fs, 'existsSync', () => false)
    assert.throws(() => load('/nonexistent.tk'), /Task file not found/)
  })

  it('reads, parses, and returns the TaskFile', (t) => {
    const content =
      '# My Project\n\n## Tasks\n\n- [ ] **T1** — First task\n'
    t.mock.method(fs, 'existsSync', () => true)
    t.mock.method(fs, 'readFileSync', () => content)
    const file = load('/tasks.tk')
    assert.equal(file.title, 'My Project')
    assert.equal(file.tasks.length, 1)
    assert.equal(file.tasks[0]!.id, 'T1')
    assert.equal(file.tasks[0]!.title, 'First task')
  })
})

// ─── save ─────────────────────────────────────────────────────────────────────

describe('save', () => {
  it('writes serialized content to the given path', (t) => {
    const written: Array<{ path: unknown; content: unknown }> = []
    t.mock.method(fs, 'writeFileSync', (path: unknown, content: unknown) => {
      written.push({ path, content })
    })
    const file: TaskFile = {
      title: 'My Project',
      tasks: [makeTask({ id: 'T1', title: 'First task' })],
    }
    save('/tasks.tk', file)
    assert.equal(written.length, 1)
    const { path, content } = written[0]!
    assert.equal(path, '/tasks.tk')
    assert.ok(typeof content === 'string' && content.includes('My Project'))
    assert.ok(typeof content === 'string' && content.includes('T1'))
  })
})
