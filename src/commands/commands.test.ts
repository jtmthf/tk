import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse } from '../parser.js'
import { listTasks } from './list.js'
import { showTask } from './show.js'
import { nextTask } from './next.js'
import { treeTask } from './tree.js'
import { depsTask } from './deps.js'
import { searchTasks } from './search.js'
import { addTask } from './add.js'
import { startTask } from './start.js'
import { doneTask } from './done.js'
import { blockTask } from './block.js'
import { unblockTask } from './unblock.js'
import { reviewTask } from './review.js'
import { cancelTask } from './cancel.js'
import { editTask } from './edit.js'
import { logTask } from './log.js'

// ─── helpers ─────────────────────────────────────────────────────────────────

const SAMPLE = `# Test Project

## Tasks

- [x] **T1** — Done task
  - log:
    - 2026-05-08 — completed

- [>] **T2** — In-progress task
  - deps: T1
  - tags: backend, auth
  - log:
    - 2026-05-08 — started
  - [x] **T6** — A subtask
  - [ ] **T7** — Another subtask
    - deps: T6

- [!] **T3** — Blocked task
  - deps: T2
  - blocked: waiting on infra team

- [ ] **T4** — Todo with dep
  - deps: T1

- [ ] **T5** — Todo no deps
  - tags: frontend

## Legend
[ ] todo · [>] doing · [x] done · [!] blocked · [-] cancelled · [?] needs review
`

let tmpDir: string

before(() => { tmpDir = mkdtempSync(join(tmpdir(), 'tk-test-')) })
after(() => { rmSync(tmpDir, { recursive: true }) })

function makeTmp(content = SAMPLE): string {
  const file = join(tmpDir, `${Date.now()}-${Math.random().toString(36).slice(2)}.tk`)
  writeFileSync(file, content)
  return file
}

function capture(fn: (out: (s: string) => void) => void): string[] {
  const lines: string[] = []
  fn((s) => lines.push(s))
  return lines
}

function loadTmp(file: string) {
  return parse(readFileSync(file, 'utf8'))
}

// ─── list ────────────────────────────────────────────────────────────────────

describe('list', () => {
  it('lists all tasks (flattened)', () => {
    const lines = capture(out => listTasks(makeTmp(), {}, out))
    assert.ok(lines.some(l => l.includes('T1')))
    assert.ok(lines.some(l => l.includes('T2')))
    assert.ok(lines.some(l => l.includes('T6')))  // subtask included
  })

  it('formats as [marker] ID — title', () => {
    const lines = capture(out => listTasks(makeTmp(), {}, out))
    const t1 = lines.find(l => l.includes('T1'))!
    assert.match(t1, /^\[x\] T1 — Done task$/)
  })

  it('filters by status', () => {
    const lines = capture(out => listTasks(makeTmp(), { status: 'todo' }, out))
    assert.ok(lines.every(l => l.startsWith('[ ]')))
    assert.ok(lines.some(l => l.includes('T5')))
    assert.ok(!lines.some(l => l.includes('T1')))
  })

  it('filters by tag', () => {
    const lines = capture(out => listTasks(makeTmp(), { tag: 'backend' }, out))
    assert.ok(lines.some(l => l.includes('T2')))
    assert.ok(!lines.some(l => l.includes('T5')))
  })

  it('outputs JSON when --json', () => {
    const lines = capture(out => listTasks(makeTmp(), { json: true }, out))
    const data = JSON.parse(lines.join('\n'))
    assert.ok(Array.isArray(data))
    assert.ok(data.some((t: { id: string }) => t.id === 'T1'))
  })

  it('shows "No tasks found." when none match', () => {
    const lines = capture(out => listTasks(makeTmp(), { status: 'cancelled' }, out))
    assert.deepEqual(lines, ['No tasks found.'])
  })
})

// ─── show ────────────────────────────────────────────────────────────────────

describe('show', () => {
  it('shows task header line', () => {
    const lines = capture(out => showTask(makeTmp(), 'T2', {}, out))
    assert.ok(lines[0]?.includes('[>] T2 — In-progress task'))
  })

  it('shows status', () => {
    const lines = capture(out => showTask(makeTmp(), 'T2', {}, out))
    assert.ok(lines.some(l => l.includes('doing')))
  })

  it('shows deps', () => {
    const lines = capture(out => showTask(makeTmp(), 'T2', {}, out))
    assert.ok(lines.some(l => l.includes('T1')))
  })

  it('shows tags', () => {
    const lines = capture(out => showTask(makeTmp(), 'T2', {}, out))
    assert.ok(lines.some(l => l.includes('backend')))
  })

  it('shows log entries', () => {
    const lines = capture(out => showTask(makeTmp(), 'T2', {}, out))
    assert.ok(lines.some(l => l.includes('started')))
  })

  it('shows subtasks', () => {
    const lines = capture(out => showTask(makeTmp(), 'T2', {}, out))
    assert.ok(lines.some(l => l.includes('T6')))
  })

  it('outputs JSON when --json', () => {
    const lines = capture(out => showTask(makeTmp(), 'T2', { json: true }, out))
    const data = JSON.parse(lines.join('\n'))
    assert.equal(data.id, 'T2')
  })

  it('throws when task not found', () => {
    assert.throws(() => showTask(makeTmp(), 'T99', {}, () => {}), /T99/)
  })
})

// ─── next ────────────────────────────────────────────────────────────────────

describe('next', () => {
  it('returns a doing task with no unresolved deps', () => {
    const lines = capture(out => nextTask(makeTmp(), {}, out))
    // T2 is doing and its dep T1 is done
    assert.ok(lines.some(l => l.includes('T2')))
  })

  it('returns a todo task with no unresolved deps when no doing tasks', () => {
    const content = `# P\n\n## Tasks\n\n- [ ] **T1** — First\n\n- [ ] **T2** — Second\n  - deps: T1\n\n## Legend\n[ ] todo\n`
    const lines = capture(out => nextTask(makeTmp(content), {}, out))
    // Only T1 is actionable (T2 has unmet dep)
    assert.ok(lines.some(l => l.includes('T1')))
    assert.ok(!lines.some(l => l.includes('T2')))
  })

  it('shows "No actionable tasks." when none available', () => {
    const content = `# P\n\n## Tasks\n\n- [x] **T1** — Done\n\n## Legend\n[ ] todo\n`
    const lines = capture(out => nextTask(makeTmp(content), {}, out))
    assert.ok(lines.some(l => l.includes('No actionable tasks')))
  })

  it('outputs JSON when --json', () => {
    const lines = capture(out => nextTask(makeTmp(), { json: true }, out))
    const data = JSON.parse(lines.join('\n'))
    assert.ok(data !== null && typeof data === 'object')
    assert.ok('id' in data)
  })

  it('outputs null JSON when no tasks', () => {
    const content = `# P\n\n## Tasks\n\n- [x] **T1** — Done\n\n## Legend\n[ ] todo\n`
    const lines = capture(out => nextTask(makeTmp(content), { json: true }, out))
    assert.equal(JSON.parse(lines.join('\n')), null)
  })
})

// ─── tree ────────────────────────────────────────────────────────────────────

describe('tree', () => {
  it('renders top-level tasks', () => {
    const lines = capture(out => treeTask(makeTmp(), undefined, out))
    assert.ok(lines.some(l => l.match(/^\[x\] T1/)))
    assert.ok(lines.some(l => l.match(/^\[>\] T2/)))
  })

  it('renders subtasks indented', () => {
    const lines = capture(out => treeTask(makeTmp(), undefined, out))
    const t6 = lines.find(l => l.includes('T6'))!
    assert.ok(t6.startsWith('  '))
  })

  it('renders subtree when id given', () => {
    const lines = capture(out => treeTask(makeTmp(), 'T2', out))
    assert.ok(lines.some(l => l.includes('T2')))
    assert.ok(lines.some(l => l.includes('T6')))
    assert.ok(!lines.some(l => l.includes('T1') && !l.includes('T10')))
  })

  it('throws when subtree id not found', () => {
    assert.throws(() => treeTask(makeTmp(), 'T99', () => {}), /T99/)
  })
})

// ─── deps ────────────────────────────────────────────────────────────────────

describe('deps', () => {
  it('shows what the task depends on', () => {
    const lines = capture(out => depsTask(makeTmp(), 'T2', {}, out))
    assert.ok(lines.some(l => l.includes('T1')))
  })

  it('shows what depends on the task', () => {
    const lines = capture(out => depsTask(makeTmp(), 'T2', {}, out))
    assert.ok(lines.some(l => l.includes('T3')))
  })

  it('outputs JSON with deps and requiredBy arrays', () => {
    const lines = capture(out => depsTask(makeTmp(), 'T2', { json: true }, out))
    const data = JSON.parse(lines.join('\n'))
    assert.ok(Array.isArray(data.deps))
    assert.ok(Array.isArray(data.requiredBy))
    assert.ok(data.deps.some((t: { id: string }) => t.id === 'T1'))
    assert.ok(data.requiredBy.some((t: { id: string }) => t.id === 'T3'))
  })

  it('throws when task not found', () => {
    assert.throws(() => depsTask(makeTmp(), 'T99', {}, () => {}), /T99/)
  })
})

// ─── search ──────────────────────────────────────────────────────────────────

describe('search', () => {
  it('finds tasks by title substring', () => {
    const lines = capture(out => searchTasks(makeTmp(), 'progress', {}, out))
    assert.ok(lines.some(l => l.includes('T2')))
  })

  it('is case-insensitive', () => {
    const lines = capture(out => searchTasks(makeTmp(), 'DONE', {}, out))
    assert.ok(lines.some(l => l.includes('T1')))
  })

  it('finds tasks by log entry content', () => {
    const lines = capture(out => searchTasks(makeTmp(), 'completed', {}, out))
    assert.ok(lines.some(l => l.includes('T1')))
  })

  it('shows "No matches." when nothing found', () => {
    const lines = capture(out => searchTasks(makeTmp(), 'zzzzxxx', {}, out))
    assert.deepEqual(lines, ['No matches.'])
  })

  it('outputs JSON when --json', () => {
    const lines = capture(out => searchTasks(makeTmp(), 'Done', { json: true }, out))
    const data = JSON.parse(lines.join('\n'))
    assert.ok(Array.isArray(data))
  })
})

// ─── add ─────────────────────────────────────────────────────────────────────

describe('add', () => {
  it('adds a top-level task and assigns next ID', () => {
    const file = makeTmp()
    capture(out => addTask(file, 'New feature', {}, out))
    const tf = loadTmp(file)
    const added = tf.tasks.find(t => t.title === 'New feature')!
    assert.ok(added)
    assert.equal(added.status, 'todo')
  })

  it('generates ID with numeric increment', () => {
    const file = makeTmp()
    const lines = capture(out => addTask(file, 'New', {}, out))
    assert.ok(lines.some(l => l.includes('T8') || l.includes('T9') || l.includes('T10')))
  })

  it('adds as subtask when --parent given', () => {
    const file = makeTmp()
    capture(out => addTask(file, 'Sub', { parent: 'T2' }, out))
    const tf = loadTmp(file)
    const parent = tf.tasks.find(t => t.id === 'T2')!
    assert.ok(parent.subtasks.some(s => s.title === 'Sub'))
  })

  it('sets deps when --deps given', () => {
    const file = makeTmp()
    capture(out => addTask(file, 'New', { deps: 'T1,T2' }, out))
    const tf = loadTmp(file)
    const added = tf.tasks[tf.tasks.length - 1]!
    assert.deepEqual(added.deps, ['T1', 'T2'])
  })

  it('sets tags when --tags given', () => {
    const file = makeTmp()
    capture(out => addTask(file, 'New', { tags: 'api,auth' }, out))
    const tf = loadTmp(file)
    const added = tf.tasks[tf.tasks.length - 1]!
    assert.deepEqual(added.tags, ['api', 'auth'])
  })

  it('throws when parent not found', () => {
    assert.throws(() => addTask(makeTmp(), 'New', { parent: 'T99' }, () => {}), /T99/)
  })
})

// ─── start ───────────────────────────────────────────────────────────────────

describe('start', () => {
  it('sets status to doing', () => {
    const file = makeTmp()
    capture(out => startTask(file, 'T5', out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T5')!
    assert.equal(task.status, 'doing')
  })

  it('adds a log entry', () => {
    const file = makeTmp()
    process.env['TK_TODAY'] = '2026-05-16'
    capture(out => startTask(file, 'T5', out))
    delete process.env['TK_TODAY']
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T5')!
    assert.ok(task.log.some(e => e.message === 'started'))
  })

  it('throws when task not found', () => {
    assert.throws(() => startTask(makeTmp(), 'T99', () => {}), /T99/)
  })
})

// ─── done ────────────────────────────────────────────────────────────────────

describe('done', () => {
  it('sets status to done', () => {
    const file = makeTmp()
    capture(out => doneTask(file, 'T2', out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.equal(task.status, 'done')
  })

  it('adds a log entry', () => {
    const file = makeTmp()
    process.env['TK_TODAY'] = '2026-05-16'
    capture(out => doneTask(file, 'T2', out))
    delete process.env['TK_TODAY']
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.ok(task.log.some(e => e.message === 'done'))
  })

  it('throws when task not found', () => {
    assert.throws(() => doneTask(makeTmp(), 'T99', () => {}), /T99/)
  })
})

// ─── block ───────────────────────────────────────────────────────────────────

describe('block', () => {
  it('sets status to blocked', () => {
    const file = makeTmp()
    capture(out => blockTask(file, 'T2', 'waiting on review', out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.equal(task.status, 'blocked')
  })

  it('stores the reason', () => {
    const file = makeTmp()
    capture(out => blockTask(file, 'T2', 'waiting on review', out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.equal(task.blocked, 'waiting on review')
  })

  it('throws when task not found', () => {
    assert.throws(() => blockTask(makeTmp(), 'T99', 'reason', () => {}), /T99/)
  })
})

// ─── unblock ─────────────────────────────────────────────────────────────────

describe('unblock', () => {
  it('sets status to todo and clears blocked reason', () => {
    const file = makeTmp()
    capture(out => unblockTask(file, 'T3', out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T3')!
    assert.equal(task.status, 'todo')
    assert.equal(task.blocked, undefined)
  })

  it('throws when task not found', () => {
    assert.throws(() => unblockTask(makeTmp(), 'T99', () => {}), /T99/)
  })
})

// ─── review ──────────────────────────────────────────────────────────────────

describe('review', () => {
  it('sets status to needs-review', () => {
    const file = makeTmp()
    capture(out => reviewTask(file, 'T2', out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.equal(task.status, 'needs-review')
  })

  it('throws when task not found', () => {
    assert.throws(() => reviewTask(makeTmp(), 'T99', () => {}), /T99/)
  })
})

// ─── cancel ──────────────────────────────────────────────────────────────────

describe('cancel', () => {
  it('sets status to cancelled', () => {
    const file = makeTmp()
    capture(out => cancelTask(file, 'T2', undefined, out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.equal(task.status, 'cancelled')
  })

  it('stores reason when provided', () => {
    const file = makeTmp()
    capture(out => cancelTask(file, 'T2', 'out of scope', out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.equal(task.cancelReason, 'out of scope')
  })

  it('throws when task not found', () => {
    assert.throws(() => cancelTask(makeTmp(), 'T99', undefined, () => {}), /T99/)
  })
})

// ─── edit ────────────────────────────────────────────────────────────────────

describe('edit', () => {
  it('updates title', () => {
    const file = makeTmp()
    capture(out => editTask(file, 'T5', { title: 'Updated title' }, out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T5')!
    assert.equal(task.title, 'Updated title')
  })

  it('replaces deps', () => {
    const file = makeTmp()
    capture(out => editTask(file, 'T2', { deps: 'T5' }, out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.deepEqual(task.deps, ['T5'])
  })

  it('replaces tags', () => {
    const file = makeTmp()
    capture(out => editTask(file, 'T2', { tags: 'frontend' }, out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.deepEqual(task.tags, ['frontend'])
  })

  it('throws when task not found', () => {
    assert.throws(() => editTask(makeTmp(), 'T99', {}, () => {}), /T99/)
  })
})

// ─── log ─────────────────────────────────────────────────────────────────────

describe('log', () => {
  it('appends a log entry with today as default date', () => {
    const file = makeTmp()
    process.env['TK_TODAY'] = '2026-05-16'
    capture(out => logTask(file, 'T2', 'fixed the bug', {}, out))
    delete process.env['TK_TODAY']
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.ok(task.log.some(e => e.date === '2026-05-16' && e.message === 'fixed the bug'))
  })

  it('uses --date when provided', () => {
    const file = makeTmp()
    capture(out => logTask(file, 'T2', 'old entry', { date: '2026-01-01' }, out))
    const tf = loadTmp(file)
    const task = tf.tasks.find(t => t.id === 'T2')!
    assert.ok(task.log.some(e => e.date === '2026-01-01'))
  })

  it('throws when task not found', () => {
    assert.throws(() => logTask(makeTmp(), 'T99', 'msg', {}, () => {}), /T99/)
  })
})
