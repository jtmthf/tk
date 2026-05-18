import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findById, parse } from '@tk/core';
import { listTasks } from './list.ts';
import { showTask } from './show.ts';
import { nextTask } from './next.ts';
import { planTask } from './plan.ts';
import { treeTask } from './tree.ts';
import { depsTask } from './deps.ts';
import { searchTasks } from './search.ts';
import { addTask } from './add.ts';
import { startTask } from './start.ts';
import { doneTask } from './done.ts';
import { blockTask } from './block.ts';
import { unblockTask } from './unblock.ts';
import { reviewTask } from './review.ts';
import { cancelTask } from './cancel.ts';
import { editTask } from './edit.ts';
import { deleteTask } from './delete.ts';
import { logTask } from './log.ts';
import { initTaskFile } from './init.ts';
import { bulkTasks } from './bulk.ts';
import { exportTasks } from './export.ts';
import { importTasks } from './import.ts';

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
`;

let tmpDir: string;

before(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'tk-test-'));
});
after(() => {
  rmSync(tmpDir, { recursive: true });
});

function makeTmp(content = SAMPLE): string {
  const file = join(tmpDir, `${Date.now()}-${Math.random().toString(36).slice(2)}.tk`);
  writeFileSync(file, content);
  return file;
}

function capture(fn: (out: (s: string) => void) => void): string[] {
  const lines: string[] = [];
  fn((s) => lines.push(s));
  return lines;
}

function loadTmp(file: string) {
  return parse(readFileSync(file, 'utf8'));
}

// ─── list ────────────────────────────────────────────────────────────────────

describe('list', () => {
  it('lists all tasks (flattened)', () => {
    const lines = capture((out) => {
      listTasks(makeTmp(), {}, out);
    });
    assert.ok(lines.some((l) => l.includes('T1')));
    assert.ok(lines.some((l) => l.includes('T2')));
    assert.ok(lines.some((l) => l.includes('T6'))); // Subtask included
  });

  it('formats as [marker] ID — title', () => {
    const lines = capture((out) => {
      listTasks(makeTmp(), {}, out);
    });
    const t1 = lines.find((l) => l.includes('T1'))!;
    assert.match(t1, /^\[x\] T1 — Done task$/);
  });

  it('filters by status', () => {
    const lines = capture((out) => {
      listTasks(makeTmp(), { status: 'todo' }, out);
    });
    assert.ok(lines.every((l) => l.startsWith('[ ]')));
    assert.ok(lines.some((l) => l.includes('T5')));
    assert.ok(!lines.some((l) => l.includes('T1')));
  });

  it('filters by tag', () => {
    const lines = capture((out) => {
      listTasks(makeTmp(), { tag: 'backend' }, out);
    });
    assert.ok(lines.some((l) => l.includes('T2')));
    assert.ok(!lines.some((l) => l.includes('T5')));
  });

  it('outputs JSON when --json', () => {
    const lines = capture((out) => {
      listTasks(makeTmp(), { json: true }, out);
    });
    const data = JSON.parse(lines.join('\n'));
    assert.ok(Array.isArray(data));
    assert.ok(data.some((t: { id: string }) => t.id === 'T1'));
  });

  it('shows "No tasks found." when none match', () => {
    const lines = capture((out) => {
      listTasks(makeTmp(), { status: 'cancelled' }, out);
    });
    assert.deepEqual(lines, ['No tasks found.']);
  });

  it('filters by priority', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { priority: 'high' }, out);
    });
    capture((out) => {
      editTask(file, ['T5'], { priority: 'low' }, out);
    });
    const lines = capture((out) => {
      listTasks(file, { priority: 'high' }, out);
    });
    assert.ok(lines.some((l) => l.includes('T2')));
    assert.ok(!lines.some((l) => l.includes('T5')));
  });

  it('filters by assignee', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { assignee: 'alice' }, out);
    });
    capture((out) => {
      editTask(file, ['T5'], { assignee: 'bob' }, out);
    });
    const lines = capture((out) => {
      listTasks(file, { assignee: 'alice' }, out);
    });
    assert.ok(lines.some((l) => l.includes('T2')));
    assert.ok(!lines.some((l) => l.includes('T5')));
  });

  it('filters by due-before', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { due: '2026-06-01' }, out);
    });
    capture((out) => {
      editTask(file, ['T5'], { due: '2026-06-15' }, out);
    });
    const lines = capture((out) => {
      listTasks(file, { dueBefore: '2026-06-10' }, out);
    });
    assert.ok(lines.some((l) => l.includes('T2')));
    assert.ok(!lines.some((l) => l.includes('T5')));
  });

  it('filters by due-after', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { due: '2026-06-01' }, out);
    });
    capture((out) => {
      editTask(file, ['T5'], { due: '2026-06-15' }, out);
    });
    const lines = capture((out) => {
      listTasks(file, { dueAfter: '2026-06-10' }, out);
    });
    assert.ok(!lines.some((l) => l.includes('T2')));
    assert.ok(lines.some((l) => l.includes('T5')));
  });

  it('sorts by priority', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { priority: 'medium' }, out);
    });
    capture((out) => {
      editTask(file, ['T5'], { priority: 'high' }, out);
    });
    const lines = capture((out) => {
      listTasks(file, { sort: 'priority' }, out);
    });
    const t5Idx = lines.findIndex((l) => l.includes('T5'));
    const t2Idx = lines.findIndex((l) => l.includes('T2'));
    assert.ok(t5Idx < t2Idx, 'high priority should come before medium');
  });

  it('sorts by due date', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { due: '2026-06-15' }, out);
    });
    capture((out) => {
      editTask(file, ['T5'], { due: '2026-06-01' }, out);
    });
    const lines = capture((out) => {
      listTasks(file, { sort: 'due' }, out);
    });
    const t5Idx = lines.findIndex((l) => l.includes('T5'));
    const t2Idx = lines.findIndex((l) => l.includes('T2'));
    assert.ok(t5Idx < t2Idx, 'earlier due date should come first');
  });
});

// ─── show ────────────────────────────────────────────────────────────────────

describe('show', () => {
  it('shows task header line', () => {
    const lines = capture((out) => {
      showTask(makeTmp(), 'T2', {}, out);
    });
    assert.ok(lines[0]?.includes('[>] T2 — In-progress task'));
  });

  it('shows status', () => {
    const lines = capture((out) => {
      showTask(makeTmp(), 'T2', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('doing')));
  });

  it('shows deps', () => {
    const lines = capture((out) => {
      showTask(makeTmp(), 'T2', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('T1')));
  });

  it('shows tags', () => {
    const lines = capture((out) => {
      showTask(makeTmp(), 'T2', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('backend')));
  });

  it('shows log entries', () => {
    const lines = capture((out) => {
      showTask(makeTmp(), 'T2', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('started')));
  });

  it('shows subtasks', () => {
    const lines = capture((out) => {
      showTask(makeTmp(), 'T2', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('T6')));
  });

  it('outputs JSON when --json', () => {
    const lines = capture((out) => {
      showTask(makeTmp(), 'T2', { json: true }, out);
    });
    const data = JSON.parse(lines.join('\n'));
    assert.equal(data.id, 'T2');
  });

  it('shows priority', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { priority: 'high' }, out);
    });
    const lines = capture((out) => {
      showTask(file, 'T2', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('priority: high')));
  });

  it('shows due date', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { due: '2026-06-01' }, out);
    });
    const lines = capture((out) => {
      showTask(file, 'T2', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('due: 2026-06-01')));
  });

  it('shows assignee', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { assignee: 'alice' }, out);
    });
    const lines = capture((out) => {
      showTask(file, 'T2', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('assignee: alice')));
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      showTask(makeTmp(), 'T99', {}, () => {});
    }, /T99/);
  });
});

// ─── next ────────────────────────────────────────────────────────────────────

describe('next', () => {
  it('returns a todo task with no unresolved deps, skipping doing tasks', () => {
    const lines = capture((out) => {
      nextTask(makeTmp(), {}, out);
    });
    // T2 is doing and its dep T1 is done, but next should skip doing tasks
    assert.ok(!lines.some((l) => l.includes('T2')));
    // T7 is the first actionable todo (subtask of T2 with resolved dep T6)
    assert.ok(lines.some((l) => l.includes('T7')));
  });

  it('returns a todo task with no unresolved deps when only todos exist', () => {
    const content = `# P\n\n## Tasks\n\n- [ ] **T1** — First\n\n- [ ] **T2** — Second\n  - deps: T1\n\n## Legend\n[ ] todo\n`;
    const lines = capture((out) => {
      nextTask(makeTmp(content), {}, out);
    });
    // Only T1 is actionable (T2 has unmet dep)
    assert.ok(lines.some((l) => l.includes('T1')));
    assert.ok(!lines.some((l) => l.includes('T2')));
  });

  it('shows "No actionable tasks." when none available', () => {
    const content = `# P\n\n## Tasks\n\n- [x] **T1** — Done\n\n## Legend\n[ ] todo\n`;
    const lines = capture((out) => {
      nextTask(makeTmp(content), {}, out);
    });
    assert.ok(lines.some((l) => l.includes('No actionable tasks')));
  });

  it('outputs JSON when --json', () => {
    const lines = capture((out) => {
      nextTask(makeTmp(), { json: true }, out);
    });
    const data = JSON.parse(lines.join('\n'));
    assert.ok(data !== null && typeof data === 'object');
    assert.ok('id' in data);
  });

  it('outputs null JSON when no tasks', () => {
    const content = `# P\n\n## Tasks\n\n- [x] **T1** — Done\n\n## Legend\n[ ] todo\n`;
    const lines = capture((out) => {
      nextTask(makeTmp(content), { json: true }, out);
    });
    assert.equal(JSON.parse(lines.join('\n')), null);
  });
});

// ─── tree ────────────────────────────────────────────────────────────────────

describe('tree', () => {
  it('renders top-level tasks', () => {
    const lines = capture((out) => {
      treeTask(makeTmp(), undefined, out);
    });
    assert.ok(lines.some((l) => /^\[x\] T1/.exec(l)));
    assert.ok(lines.some((l) => /^\[>\] T2/.exec(l)));
  });

  it('renders subtasks indented', () => {
    const lines = capture((out) => {
      treeTask(makeTmp(), undefined, out);
    });
    const t6 = lines.find((l) => l.includes('T6'))!;
    assert.ok(t6.startsWith('  '));
  });

  it('renders subtree when id given', () => {
    const lines = capture((out) => {
      treeTask(makeTmp(), 'T2', out);
    });
    assert.ok(lines.some((l) => l.includes('T2')));
    assert.ok(lines.some((l) => l.includes('T6')));
    assert.ok(!lines.some((l) => l.includes('T1') && !l.includes('T10')));
  });

  it('throws when subtree id not found', () => {
    assert.throws(() => {
      treeTask(makeTmp(), 'T99', () => {});
    }, /T99/);
  });
});

// ─── deps ────────────────────────────────────────────────────────────────────

describe('deps', () => {
  it('shows what the task depends on', () => {
    const lines = capture((out) => {
      depsTask(makeTmp(), 'T2', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('T1')));
  });

  it('shows what depends on the task', () => {
    const lines = capture((out) => {
      depsTask(makeTmp(), 'T2', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('T3')));
  });

  it('outputs JSON with deps and requiredBy arrays', () => {
    const lines = capture((out) => {
      depsTask(makeTmp(), 'T2', { json: true }, out);
    });
    const data = JSON.parse(lines.join('\n'));
    assert.ok(Array.isArray(data.deps));
    assert.ok(Array.isArray(data.requiredBy));
    assert.ok(data.deps.some((t: { id: string }) => t.id === 'T1'));
    assert.ok(data.requiredBy.some((t: { id: string }) => t.id === 'T3'));
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      depsTask(makeTmp(), 'T99', {}, () => {});
    }, /T99/);
  });
});

// ─── search ──────────────────────────────────────────────────────────────────

describe('search', () => {
  it('finds tasks by title substring', () => {
    const lines = capture((out) => {
      searchTasks(makeTmp(), 'progress', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('T2')));
  });

  it('is case-insensitive', () => {
    const lines = capture((out) => {
      searchTasks(makeTmp(), 'DONE', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('T1')));
  });

  it('finds tasks by log entry content', () => {
    const lines = capture((out) => {
      searchTasks(makeTmp(), 'completed', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('T1')));
  });

  it('shows "No matches." when nothing found', () => {
    const lines = capture((out) => {
      searchTasks(makeTmp(), 'zzzzxxx', {}, out);
    });
    assert.deepEqual(lines, ['No matches.']);
  });

  it('outputs JSON when --json', () => {
    const lines = capture((out) => {
      searchTasks(makeTmp(), 'Done', { json: true }, out);
    });
    const data = JSON.parse(lines.join('\n'));
    assert.ok(Array.isArray(data));
  });
});

// ─── add ─────────────────────────────────────────────────────────────────────

describe('add', () => {
  it('adds a top-level task and assigns next ID', () => {
    const file = makeTmp();
    capture((out) => {
      addTask(file, 'New feature', {}, out);
    });
    const tf = loadTmp(file);
    const added = tf.tasks.find((t) => t.title === 'New feature')!;
    assert.ok(added);
    assert.equal(added.status, 'todo');
  });

  it('generates ID with numeric increment', () => {
    const file = makeTmp();
    const lines = capture((out) => {
      addTask(file, 'New', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('T8') || l.includes('T9') || l.includes('T10')));
  });

  it('adds as subtask when --parent given', () => {
    const file = makeTmp();
    capture((out) => {
      addTask(file, 'Sub', { parent: 'T2' }, out);
    });
    const tf = loadTmp(file);
    const parent = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(parent.subtasks.some((s) => s.title === 'Sub'));
  });

  it('sets deps when --deps given', () => {
    const file = makeTmp();
    capture((out) => {
      addTask(file, 'New', { deps: 'T1,T2' }, out);
    });
    const tf = loadTmp(file);
    const added = tf.tasks.at(-1)!;
    assert.deepEqual(added.deps, ['T1', 'T2']);
  });

  it('sets tags when --tags given', () => {
    const file = makeTmp();
    capture((out) => {
      addTask(file, 'New', { tags: 'api,auth' }, out);
    });
    const tf = loadTmp(file);
    const added = tf.tasks.at(-1)!;
    assert.deepEqual(added.tags, ['api', 'auth']);
  });

  it('throws when parent not found', () => {
    assert.throws(() => {
      addTask(makeTmp(), 'New', { parent: 'T99' }, () => {});
    }, /T99/);
  });
});

// ─── start ───────────────────────────────────────────────────────────────────

describe('start', () => {
  it('sets status to doing', () => {
    const file = makeTmp();
    capture((out) => {
      startTask(file, ['T5'], {}, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.status, 'doing');
  });

  it('adds a log entry', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      startTask(file, ['T5'], {}, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.ok(task.log.some((e) => e.message === 'started'));
  });

  it('logs status as doing', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      startTask(file, ['T5'], {}, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.ok(task.log.some((e) => e.message === 'started' && e.status === 'doing'));
  });

  it('uses custom message when --message provided', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      startTask(file, ['T5'], { message: 'picked up' }, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.ok(task.log.some((e) => e.message === 'picked up' && e.status === 'doing'));
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      startTask(makeTmp(), ['T99'], {}, () => {});
    }, /T99/);
  });
});

// ─── done ────────────────────────────────────────────────────────────────────

describe('done', () => {
  it('sets status to done', () => {
    const file = makeTmp();
    capture((out) => {
      doneTask(file, ['T2'], {}, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.equal(task.status, 'done');
  });

  it('adds a log entry', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      doneTask(file, ['T2'], {}, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(task.log.some((e) => e.message === 'done'));
  });

  it('logs status as done', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      doneTask(file, ['T2'], {}, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(task.log.some((e) => e.message === 'done' && e.status === 'done'));
  });

  it('uses custom message when --message provided', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      doneTask(file, ['T2'], { message: 'shipped to prod' }, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(task.log.some((e) => e.message === 'shipped to prod' && e.status === 'done'));
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      doneTask(makeTmp(), ['T99'], {}, () => {});
    }, /T99/);
  });
});

// ─── block ───────────────────────────────────────────────────────────────────

describe('block', () => {
  it('sets status to blocked', () => {
    const file = makeTmp();
    capture((out) => {
      blockTask(file, ['T2'], 'waiting on review', out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.equal(task.status, 'blocked');
  });

  it('stores the reason', () => {
    const file = makeTmp();
    capture((out) => {
      blockTask(file, ['T2'], 'waiting on review', out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.equal(task.blocked, 'waiting on review');
  });

  it('adds a log entry with status blocked', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      blockTask(file, ['T2'], 'waiting on review', out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(
      task.log.some((e) => e.message === 'blocked: waiting on review' && e.status === 'blocked'),
    );
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      blockTask(makeTmp(), ['T99'], 'reason', () => {});
    }, /T99/);
  });
});

// ─── unblock ─────────────────────────────────────────────────────────────────

describe('unblock', () => {
  it('sets status to todo and clears blocked reason', () => {
    const file = makeTmp();
    capture((out) => {
      unblockTask(file, ['T3'], {}, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T3')!;
    assert.equal(task.status, 'todo');
    assert.equal(task.blocked, undefined);
  });

  it('restores doing status when task was doing before block', () => {
    const file = makeTmp();
    capture((out) => {
      startTask(file, ['T5'], {}, out);
    });
    capture((out) => {
      blockTask(file, ['T5'], 'waiting', out);
    });
    capture((out) => {
      unblockTask(file, ['T5'], {}, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.status, 'doing');
  });

  it('restores needs-review status when task was in review before block', () => {
    const file = makeTmp();
    capture((out) => {
      startTask(file, ['T5'], {}, out);
    });
    capture((out) => {
      reviewTask(file, ['T5'], {}, out);
    });
    capture((out) => {
      blockTask(file, ['T5'], 'waiting', out);
    });
    capture((out) => {
      unblockTask(file, ['T5'], {}, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.status, 'needs-review');
  });

  it('defaults to todo when no prior status event in log', () => {
    const file = makeTmp();
    capture((out) => {
      unblockTask(file, ['T3'], {}, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T3')!;
    assert.equal(task.status, 'todo');
  });

  it('skips prior blocked statuses when inferring previous status', () => {
    const file = makeTmp();
    capture((out) => {
      startTask(file, ['T5'], {}, out);
    });
    capture((out) => {
      blockTask(file, ['T5'], 'first', out);
    });
    capture((out) => {
      blockTask(file, ['T5'], 'second', out);
    });
    capture((out) => {
      unblockTask(file, ['T5'], {}, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.status, 'doing');
  });

  it('adds an unblocked log entry with restored status', () => {
    const file = makeTmp();
    capture((out) => {
      startTask(file, ['T5'], {}, out);
    });
    capture((out) => {
      blockTask(file, ['T5'], 'waiting', out);
    });
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      unblockTask(file, ['T5'], {}, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.ok(task.log.some((e) => e.message === 'unblocked' && e.status === 'doing'));
  });

  it('uses custom message when --message provided', () => {
    const file = makeTmp();
    capture((out) => {
      startTask(file, ['T5'], {}, out);
    });
    capture((out) => {
      blockTask(file, ['T5'], 'waiting', out);
    });
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      unblockTask(file, ['T5'], { message: 'infra is back' }, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.ok(task.log.some((e) => e.message === 'infra is back' && e.status === 'doing'));
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      unblockTask(makeTmp(), ['T99'], {}, () => {});
    }, /T99/);
  });
});

// ─── review ──────────────────────────────────────────────────────────────────

describe('review', () => {
  it('sets status to needs-review', () => {
    const file = makeTmp();
    capture((out) => {
      reviewTask(file, ['T2'], {}, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.equal(task.status, 'needs-review');
  });

  it('adds a log entry with status needs-review', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      reviewTask(file, ['T2'], {}, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(
      task.log.some((e) => e.message === 'submitted for review' && e.status === 'needs-review'),
    );
  });

  it('uses custom message when --message provided', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      reviewTask(file, ['T2'], { message: 'ready for QA' }, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(task.log.some((e) => e.message === 'ready for QA' && e.status === 'needs-review'));
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      reviewTask(makeTmp(), ['T99'], {}, () => {});
    }, /T99/);
  });
});

// ─── cancel ──────────────────────────────────────────────────────────────────

describe('cancel', () => {
  it('sets status to cancelled', () => {
    const file = makeTmp();
    capture((out) => {
      cancelTask(file, ['T2'], undefined, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.equal(task.status, 'cancelled');
  });

  it('stores reason when provided', () => {
    const file = makeTmp();
    capture((out) => {
      cancelTask(file, ['T2'], 'out of scope', out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.equal(task.cancelReason, 'out of scope');
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      cancelTask(makeTmp(), ['T99'], undefined, () => {});
    }, /T99/);
  });

  it('adds a log entry with status cancelled', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      cancelTask(file, ['T2'], 'out of scope', out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(
      task.log.some((e) => e.message === 'cancelled: out of scope' && e.status === 'cancelled'),
    );
  });

  it('clears cancelReason when cancelled without a reason after prior cancel with reason', () => {
    const file = makeTmp();
    capture((out) => {
      cancelTask(file, ['T2'], 'old reason', out);
    });
    capture((out) => {
      startTask(file, ['T2'], {}, out);
    });
    capture((out) => {
      cancelTask(file, ['T2'], undefined, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.equal(task.status, 'cancelled');
    assert.equal(task.cancelReason, undefined);
  });
});

// ─── delete ──────────────────────────────────────────────────────────────────

describe('delete', () => {
  it('removes a top-level task', () => {
    const file = makeTmp();
    capture((out) => {
      deleteTask(file, ['T5'], {}, out);
    });
    const tf = loadTmp(file);
    assert.equal(
      tf.tasks.find((t) => t.id === 'T5'),
      undefined,
    );
  });

  it('cascade-deletes subtasks', () => {
    const file = makeTmp();
    capture((out) => {
      deleteTask(file, ['T2'], { force: true }, out);
    });
    const tf = loadTmp(file);
    assert.equal(
      tf.tasks.find((t) => t.id === 'T2'),
      undefined,
    );
    assert.equal(findById(tf, 'T6'), undefined);
    assert.equal(findById(tf, 'T7'), undefined);
  });

  it('keeps subtasks with --keep-subtasks', () => {
    const file = makeTmp();
    capture((out) => {
      deleteTask(file, ['T2'], { force: true, keepSubtasks: true }, out);
    });
    const tf = loadTmp(file);
    assert.equal(
      tf.tasks.find((t) => t.id === 'T2'),
      undefined,
    );
    assert.ok(findById(tf, 'T6'));
    assert.ok(findById(tf, 'T7'));
  });

  it('warns when task has dependents', () => {
    const file = makeTmp();
    assert.throws(() => {
      deleteTask(file, ['T1'], {}, () => {});
    }, /depended on by/);
  });

  it('allows delete with dependents when --force', () => {
    const file = makeTmp();
    capture((out) => {
      deleteTask(file, ['T1'], { force: true }, out);
    });
    const tf = loadTmp(file);
    assert.equal(
      tf.tasks.find((t) => t.id === 'T1'),
      undefined,
    );
  });

  it('cleans up dangling dep references after delete', () => {
    const file = makeTmp();
    capture((out) => {
      deleteTask(file, ['T1'], { force: true }, out);
    });
    const tf = loadTmp(file);
    const t2 = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(!t2.deps.includes('T1'));
    const t4 = tf.tasks.find((t) => t.id === 'T4')!;
    assert.ok(!t4.deps.includes('T1'));
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      deleteTask(makeTmp(), ['T99'], {}, () => {});
    }, /T99/);
  });
});

// ─── edit ────────────────────────────────────────────────────────────────────

describe('edit', () => {
  it('updates title', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T5'], { title: 'Updated title' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.title, 'Updated title');
  });

  it('replaces deps', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T4'], { deps: 'T5' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T4')!;
    assert.deepEqual(task.deps, ['T5']);
  });

  it('replaces tags', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { tags: 'frontend' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.deepEqual(task.tags, ['frontend']);
  });

  it('appends deps with --add-deps', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T4'], { addDeps: 'T5' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T4')!;
    assert.deepEqual(task.deps, ['T1', 'T5']);
  });

  it('deduplicates when appending deps', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T4'], { addDeps: 'T1' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T4')!;
    assert.deepEqual(task.deps, ['T1']);
  });

  it('removes deps with --remove-deps', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T4'], { removeDeps: 'T1' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T4')!;
    assert.deepEqual(task.deps, []);
  });

  it('removing a non-existent dep is a no-op', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T4'], { removeDeps: 'T99' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T4')!;
    assert.deepEqual(task.deps, ['T1']);
  });

  it('appends tags with --add-tags', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T5'], { addTags: 'backend' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.deepEqual(task.tags, ['frontend', 'backend']);
  });

  it('removes tags with --remove-tags', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { removeTags: 'backend' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.deepEqual(task.tags, ['auth']);
  });

  it('--deps overrides --add-deps (full replace wins)', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T4'], { addDeps: 'T6', deps: 'T5' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T4')!;
    assert.deepEqual(task.deps, ['T5']);
  });

  it('sets priority', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T5'], { priority: 'high' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.priority, 'high');
  });

  it('sets due date', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T5'], { due: '2026-06-01' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.due, '2026-06-01');
  });

  it('sets assignee', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T5'], { assignee: 'alice' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.assignee, 'alice');
  });

  it('clears priority', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T5'], { priority: 'high' }, out);
    });
    capture((out) => {
      editTask(file, ['T5'], { clearPriority: true }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.priority, undefined);
  });

  it('clears due date', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T5'], { due: '2026-06-01' }, out);
    });
    capture((out) => {
      editTask(file, ['T5'], { clearDue: true }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.due, undefined);
  });

  it('clears assignee', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T5'], { assignee: 'alice' }, out);
    });
    capture((out) => {
      editTask(file, ['T5'], { clearAssignee: true }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.assignee, undefined);
  });

  it('auto-blocks a doing task when adding unresolved deps', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2'], { addDeps: 'T5' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.equal(task.status, 'blocked');
    assert.ok(task.blocked?.includes('T5'));
    assert.ok(task.log.some((e) => e.status === 'blocked' && e.message.includes('T5')));
  });

  it('does not auto-block a todo task when adding unresolved deps', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T5'], { addDeps: 'T2' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T5')!;
    assert.equal(task.status, 'todo');
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      editTask(makeTmp(), ['T99'], {}, () => {});
    }, /T99/);
  });
});

// ─── log ─────────────────────────────────────────────────────────────────────

describe('log', () => {
  it('appends a log entry with today as default date', () => {
    const file = makeTmp();
    process.env.TK_TODAY = '2026-05-16';
    capture((out) => {
      logTask(file, ['T2'], 'fixed the bug', {}, out);
    });
    delete process.env.TK_TODAY;
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(task.log.some((e) => e.date === '2026-05-16' && e.message === 'fixed the bug'));
  });

  it('uses --date when provided', () => {
    const file = makeTmp();
    capture((out) => {
      logTask(file, ['T2'], 'old entry', { date: '2026-01-01' }, out);
    });
    const tf = loadTmp(file);
    const task = tf.tasks.find((t) => t.id === 'T2')!;
    assert.ok(task.log.some((e) => e.date === '2026-01-01'));
  });

  it('throws when task not found', () => {
    assert.throws(() => {
      logTask(makeTmp(), ['T99'], 'msg', {}, () => {});
    }, /T99/);
  });
});

// ─── init ─────────────────────────────────────────────────────────────────────

describe('init', () => {
  it('creates a file when it does not exist', () => {
    const file = join(tmpDir, `${Date.now()}-init-new.tk`);
    const lines = capture((out) => {
      initTaskFile(file, {}, out);
    });
    assert.ok(lines.some((l) => l.startsWith('Initialized')));
    assert.ok(existsSync(file));
    const content = readFileSync(file, 'utf8');
    assert.ok(content.includes('## Tasks'));
  });

  it('reports already exists when file is present', () => {
    const file = makeTmp();
    const lines = capture((out) => {
      initTaskFile(file, {}, out);
    });
    assert.ok(lines.some((l) => l.includes('already exists')));
  });

  it('overwrites when --force', () => {
    const file = makeTmp();
    const lines = capture((out) => {
      initTaskFile(file, { force: true }, out);
    });
    assert.ok(lines.some((l) => l.startsWith('Initialized')));
    const content = readFileSync(file, 'utf8');
    assert.ok(!content.includes('T1'));
    assert.ok(content.includes('## Tasks'));
  });

  it('writes a file that round-trips through parse', () => {
    const file = join(tmpDir, `${Date.now()}-init-rt.tk`);
    capture((out) => {
      initTaskFile(file, {}, out);
    });
    const content = readFileSync(file, 'utf8');
    const parsed = parse(content);
    assert.equal(parsed.title, 'Tasks');
    assert.deepEqual(parsed.tasks, []);
  });
});

// ─── plan ────────────────────────────────────────────────────────────────────

const PLAN_SAMPLE = `# Plan Test

## Tasks

- [ ] **T1** — Design API

- [ ] **T2** — Implement auth
  - deps: T1

- [ ] **T3** — Write tests
  - deps: T1

- [ ] **T4** — Deploy
  - deps: T2, T3

- [ ] **T5** — Set up CI

## Legend
[ ] todo · [>] doing · [x] done · [!] blocked · [-] cancelled · [?] needs review
`;

const CYCLE_SAMPLE = `# Cycle Test

## Tasks

- [ ] **T1** — Task A
  - deps: T2

- [ ] **T2** — Task B
  - deps: T1

## Legend
[ ] todo · [>] doing · [x] done · [!] blocked · [-] cancelled · [?] needs review
`;

describe('plan', () => {
  it('shows "No tasks found." for empty file', () => {
    const file = makeTmp('# Empty\n\n## Tasks\n\n## Legend');
    const lines = capture((out) => {
      planTask(file, undefined, {}, out);
    });
    assert.ok(lines.some((l) => l.includes('No tasks found')));
  });

  it('produces text plan with waves and critical path', () => {
    const file = makeTmp(PLAN_SAMPLE);
    const lines = capture((out) => {
      planTask(file, undefined, {}, out);
    });
    assert.ok(lines.some((l) => l.includes('Execution Plan')));
    assert.ok(lines.some((l) => l.includes('Critical path')));
    assert.ok(lines.some((l) => l.includes('Wave 0 (ready now)'))); // T1, T5
    assert.ok(lines.some((l) => l.includes('Wave 1'))); // T2, T3
    assert.ok(lines.some((l) => l.includes('Wave 2'))); // T4
  });

  it('produces JSON plan', () => {
    const file = makeTmp(PLAN_SAMPLE);
    const lines = capture((out) => {
      planTask(file, undefined, { json: true }, out);
    });
    const data = JSON.parse(lines.join('\n'));
    assert.equal(data.mode, 'project');
    assert.equal(data.hasCycles, false);
    assert.ok(Array.isArray(data.waves));
    assert.ok(data.waves.length > 0);
    assert.ok(Array.isArray(data.criticalPath));
    assert.ok(data.totalTasks > 0);
  });

  it('produces DOT output', () => {
    const file = makeTmp(PLAN_SAMPLE);
    const lines = capture((out) => {
      planTask(file, undefined, { dot: true }, out);
    });
    const dot = lines.join('\n');
    assert.ok(dot.includes('digraph'));
    assert.ok(dot.includes('T1 -> T2'));
    assert.ok(dot.includes('T1 -> T3'));
    assert.ok(dot.includes('T2 -> T4'));
    assert.ok(dot.includes('T3 -> T4'));
  });

  it('produces Mermaid output', () => {
    const file = makeTmp(PLAN_SAMPLE);
    const lines = capture((out) => {
      planTask(file, undefined, { mermaid: true }, out);
    });
    const mmd = lines.join('\n');
    assert.ok(mmd.includes('graph TD'));
    assert.ok(mmd.includes('T1 --> T2'));
    assert.ok(mmd.includes('T1 --> T3'));
    assert.ok(mmd.includes('T2 --> T4'));
    assert.ok(mmd.includes('T3 --> T4'));
  });

  it('target mode shows subgraph plan', () => {
    const file = makeTmp(PLAN_SAMPLE);
    const lines = capture((out) => {
      planTask(file, 'T4', {}, out);
    });
    assert.ok(lines.some((l) => l.includes('Plan to reach T4')));
    // Should not include T5 (unrelated task)
    assert.ok(!lines.some((l) => l.includes('T5')));
    assert.ok(lines.some((l) => l.includes('T1')));
    assert.ok(lines.some((l) => l.includes('T2')));
    assert.ok(lines.some((l) => l.includes('T3')));
    assert.ok(lines.some((l) => l.includes('T4')));
  });

  it('target mode with --json returns correct structure', () => {
    const file = makeTmp(PLAN_SAMPLE);
    const lines = capture((out) => {
      planTask(file, 'T4', { json: true }, out);
    });
    const data = JSON.parse(lines.join('\n'));
    assert.equal(data.mode, 'task');
    assert.equal(data.targetId, 'T4');
    assert.equal(data.totalTasks, 4);
  });

  it('detects cycles in text mode', () => {
    const file = makeTmp(CYCLE_SAMPLE);
    const lines = capture((out) => {
      planTask(file, undefined, {}, out);
    });
    assert.ok(lines.some((l) => l.includes('Cannot compute plan')));
    assert.ok(lines.some((l) => l.includes('circular')));
    assert.ok(lines.some((l) => l.includes('T1')));
    assert.ok(lines.some((l) => l.includes('T2')));
  });

  it('still produces DOT output even when cycles exist', () => {
    const file = makeTmp(CYCLE_SAMPLE);
    const lines = capture((out) => {
      planTask(file, undefined, { dot: true }, out);
    });
    const dot = lines.join('\n');
    assert.ok(dot.includes('digraph'));
    assert.ok(dot.includes('Cycle detected'));
    assert.ok(dot.includes('T1 -> T2'));
    assert.ok(dot.includes('T2 -> T1'));
  });

  it('throws when target task not found', () => {
    assert.throws(() => {
      planTask(makeTmp(PLAN_SAMPLE), 'T99', {}, () => {});
    }, /T99/);
  });
});

// ─── variadic commands ───────────────────────────────────────────────────────

describe('variadic start', () => {
  it('starts multiple tasks', () => {
    const file = makeTmp();
    capture((out) => {
      startTask(file, ['T4', 'T5'], {}, out);
    });
    const tf = loadTmp(file);
    assert.equal(tf.tasks.find((t) => t.id === 'T4')!.status, 'doing');
    assert.equal(tf.tasks.find((t) => t.id === 'T5')!.status, 'doing');
  });
});

describe('variadic done', () => {
  it('completes multiple tasks', () => {
    const file = makeTmp();
    capture((out) => {
      doneTask(file, ['T2', 'T5'], {}, out);
    });
    const tf = loadTmp(file);
    assert.equal(tf.tasks.find((t) => t.id === 'T2')!.status, 'done');
    assert.equal(tf.tasks.find((t) => t.id === 'T5')!.status, 'done');
  });
});

describe('variadic block', () => {
  it('blocks multiple tasks with --reason', () => {
    const file = makeTmp();
    capture((out) => {
      blockTask(file, ['T2', 'T5'], 'waiting on review', out);
    });
    const tf = loadTmp(file);
    assert.equal(tf.tasks.find((t) => t.id === 'T2')!.status, 'blocked');
    assert.equal(tf.tasks.find((t) => t.id === 'T5')!.status, 'blocked');
  });
});

describe('variadic cancel', () => {
  it('cancels multiple tasks with --reason', () => {
    const file = makeTmp();
    capture((out) => {
      cancelTask(file, ['T2', 'T5'], 'out of scope', out);
    });
    const tf = loadTmp(file);
    assert.equal(tf.tasks.find((t) => t.id === 'T2')!.status, 'cancelled');
    assert.equal(tf.tasks.find((t) => t.id === 'T5')!.status, 'cancelled');
  });

  it('cancels without reason', () => {
    const file = makeTmp();
    capture((out) => {
      cancelTask(file, ['T2'], undefined, out);
    });
    const tf = loadTmp(file);
    assert.equal(tf.tasks.find((t) => t.id === 'T2')!.status, 'cancelled');
    assert.equal(tf.tasks.find((t) => t.id === 'T2')!.cancelReason, undefined);
  });
});

describe('variadic log', () => {
  it('logs to multiple tasks with --message', () => {
    const file = makeTmp();
    capture((out) => {
      logTask(file, ['T2', 'T5'], 'synced with team', {}, out);
    });
    const tf = loadTmp(file);
    assert.ok(
      tf.tasks.find((t) => t.id === 'T2')!.log.some((e) => e.message === 'synced with team'),
    );
    assert.ok(
      tf.tasks.find((t) => t.id === 'T5')!.log.some((e) => e.message === 'synced with team'),
    );
  });
});

describe('variadic edit', () => {
  it('edits multiple tasks', () => {
    const file = makeTmp();
    capture((out) => {
      editTask(file, ['T2', 'T5'], { addTags: 'backend' }, out);
    });
    const tf = loadTmp(file);
    assert.ok(tf.tasks.find((t) => t.id === 'T2')!.tags.includes('backend'));
    assert.ok(tf.tasks.find((t) => t.id === 'T5')!.tags.includes('backend'));
  });
});

describe('variadic delete', () => {
  it('deletes multiple tasks', () => {
    const file = makeTmp();
    capture((out) => {
      deleteTask(file, ['T1', 'T5'], { force: true }, out);
    });
    const tf = loadTmp(file);
    assert.equal(
      tf.tasks.find((t) => t.id === 'T1'),
      undefined,
    );
    assert.equal(
      tf.tasks.find((t) => t.id === 'T5'),
      undefined,
    );
  });
});

// ─── bulk ────────────────────────────────────────────────────────────────────

describe('bulk', () => {
  it('starts multiple tasks', () => {
    const file = makeTmp();
    capture((out) => {
      bulkTasks(file, ['T4', 'T5'], { start: true }, out);
    });
    const tf = loadTmp(file);
    assert.equal(tf.tasks.find((t) => t.id === 'T4')!.status, 'doing');
    assert.equal(tf.tasks.find((t) => t.id === 'T5')!.status, 'doing');
  });

  it('applies status and metadata together', () => {
    const file = makeTmp();
    capture((out) => {
      bulkTasks(file, ['T5'], { start: true, tagAdd: 'backend' }, out);
    });
    const tf = loadTmp(file);
    assert.equal(tf.tasks.find((t) => t.id === 'T5')!.status, 'doing');
    assert.ok(tf.tasks.find((t) => t.id === 'T5')!.tags.includes('backend'));
  });

  it('blocks with --block-reason', () => {
    const file = makeTmp();
    capture((out) => {
      bulkTasks(file, ['T4', 'T5'], { block: true, blockReason: 'waiting' }, out);
    });
    const tf = loadTmp(file);
    assert.equal(tf.tasks.find((t) => t.id === 'T4')!.status, 'blocked');
    assert.equal(tf.tasks.find((t) => t.id === 'T4')!.blocked, 'waiting');
  });

  it('throws on conflicting status flags', () => {
    assert.throws(() => {
      bulkTasks(makeTmp(), ['T5'], { done: true, start: true }, () => {});
    }, /Only one status/);
  });
});

// ─── export ──────────────────────────────────────────────────────────────────

describe('export', () => {
  it('exports JSON to stdout by default', () => {
    const lines = capture((out) => {
      exportTasks(makeTmp(), {}, out);
    });
    const data = JSON.parse(lines.join('\n'));
    assert.ok(data.title);
    assert.ok(Array.isArray(data.tasks));
    assert.ok(data.tasks.some((t: { id: string }) => t.id === 'T1'));
  });

  it('exports CSV to stdout', () => {
    const lines = capture((out) => {
      exportTasks(makeTmp(), { format: 'csv' }, out);
    });
    const csv = lines.join('\n');
    assert.ok(csv.includes('id,title,status'));
    assert.ok(csv.includes('T1'));
  });

  it('filters by status', () => {
    const lines = capture((out) => {
      exportTasks(makeTmp(), { format: 'json', status: 'todo' }, out);
    });
    const data = JSON.parse(lines.join('\n'));
    assert.ok(data.tasks.every((t: { status: string }) => t.status === 'todo'));
  });
});

// ─── import ─────────────────────────────────────────────────────────────────

describe('import', () => {
  it('imports CSV tasks', () => {
    const csvContent = `id,title,status,deps,tags,priority,due,assignee,blocked,canceled,parent,log
T99,Imported,todo,[],[],,,,,,,[]`;
    const importFile = join(tmpDir, 'import.csv');
    writeFileSync(importFile, csvContent);

    const tkFile = makeTmp();
    capture((out) => {
      importTasks(tkFile, importFile, {}, out);
    });
    const tf = loadTmp(tkFile);
    assert.ok(tf.tasks.some((t) => t.id === 'T99'));
    assert.equal(tf.tasks.find((t) => t.id === 'T99')!.title, 'Imported');
  });

  it('imports JSON tasks with --replace', () => {
    const jsonContent = JSON.stringify({
      tasks: [
        { deps: [], id: 'T99', log: [], status: 'todo', subtasks: [], tags: [], title: 'Imported' },
      ],
    });
    const importFile = join(tmpDir, 'import.json');
    writeFileSync(importFile, jsonContent);

    const tkFile = makeTmp();
    capture((out) => {
      importTasks(tkFile, importFile, { replace: true }, out);
    });
    const tf = loadTmp(tkFile);
    assert.equal(tf.tasks.length, 1);
    assert.equal(tf.tasks[0]!.id, 'T99');
  });

  it('dry-run does not save', () => {
    const jsonContent = JSON.stringify({
      tasks: [
        { deps: [], id: 'T99', log: [], status: 'todo', subtasks: [], tags: [], title: 'Imported' },
      ],
    });
    const importFile = join(tmpDir, 'import-dry.json');
    writeFileSync(importFile, jsonContent);

    const tkFile = makeTmp();
    capture((out) => {
      importTasks(tkFile, importFile, { dryRun: true }, out);
    });
    const tf = loadTmp(tkFile);
    assert.equal(
      tf.tasks.find((t) => t.id === 'T99'),
      undefined,
    );
  });
});
