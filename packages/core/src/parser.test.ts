import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parse, serialize } from './parser.ts';
import type { TaskFile, TaskStatus } from './types.ts';

// ─── parse ────────────────────────────────────────────────────────────────────

describe('parse', () => {
  describe('title', () => {
    it('extracts the h1 title', () => {
      const file = parse('# My Project\n\n## Tasks\n');
      assert.equal(file.title, 'My Project');
    });

    it('returns empty title when no h1 is present', () => {
      const file = parse('## Tasks\n');
      assert.equal(file.title, '');
    });
  });

  describe('tasks section', () => {
    it('returns empty tasks when no ## Tasks section', () => {
      const file = parse('# Title\n');
      assert.deepEqual(file.tasks, []);
    });

    it('returns empty tasks when ## Tasks section is empty', () => {
      const file = parse('# Title\n\n## Tasks\n\n## Legend\n');
      assert.deepEqual(file.tasks, []);
    });
  });

  describe('task status markers', () => {
    const cases: [string, string][] = [
      [' ', 'todo'],
      ['>', 'doing'],
      ['x', 'done'],
      ['!', 'blocked'],
      ['-', 'cancelled'],
      ['?', 'needs-review'],
    ];
    for (const [marker, status] of cases) {
      it(`parses [${marker}] as ${status}`, () => {
        const file = parse(`## Tasks\n\n- [${marker}] **T1** — Task\n`);
        assert.equal(file.tasks[0]!.status, status);
      });
    }
  });

  describe('task fields', () => {
    it('parses id and title', () => {
      const file = parse('## Tasks\n\n- [ ] **T42** — Do the thing\n');
      const task = file.tasks[0]!;
      assert.equal(task.id, 'T42');
      assert.equal(task.title, 'Do the thing');
    });

    it('defaults to empty deps, tags, log, and subtasks', () => {
      const file = parse('## Tasks\n\n- [ ] **T1** — Task\n');
      const task = file.tasks[0]!;
      assert.deepEqual(task.deps, []);
      assert.deepEqual(task.tags, []);
      assert.deepEqual(task.log, []);
      assert.deepEqual(task.subtasks, []);
    });

    it('parses deps', () => {
      const file = parse('## Tasks\n\n- [ ] **T2** — Task\n  - deps: T1, T3\n');
      assert.deepEqual(file.tasks[0]!.deps, ['T1', 'T3']);
    });

    it('parses tags', () => {
      const file = parse('## Tasks\n\n- [ ] **T1** — Task\n  - tags: backend, auth\n');
      assert.deepEqual(file.tasks[0]!.tags, ['backend', 'auth']);
    });

    it('parses blocked reason', () => {
      const file = parse('## Tasks\n\n- [!] **T1** — Task\n  - blocked: waiting on infra\n');
      assert.equal(file.tasks[0]!.blocked, 'waiting on infra');
    });

    it('parses cancelReason', () => {
      const file = parse('## Tasks\n\n- [-] **T1** — Task\n  - cancelReason: no longer needed\n');
      assert.equal(file.tasks[0]!.cancelReason, 'no longer needed');
    });

    it('parses log entries', () => {
      const input = [
        '## Tasks',
        '',
        '- [x] **T1** — Task',
        '  - log:',
        '    - 2026-05-08 — started',
        '    - 2026-05-09 — finished',
        '',
      ].join('\n');
      const file = parse(input);
      assert.deepEqual(file.tasks[0]!.log, [
        { date: '2026-05-08', message: 'started' },
        { date: '2026-05-09', message: 'finished' },
      ]);
    });

    it('parses log entries with status suffix', () => {
      const input = [
        '## Tasks',
        '',
        '- [>] **T1** — Task',
        '  - log:',
        '    - 2026-05-08 — started [doing]',
        '    - 2026-05-09 — blocked: waiting [blocked]',
        '',
      ].join('\n');
      const file = parse(input);
      assert.deepEqual(file.tasks[0]!.log, [
        { date: '2026-05-08', message: 'started', status: 'doing' },
        { date: '2026-05-09', message: 'blocked: waiting', status: 'blocked' },
      ]);
    });

    it('parses log entries with all status values', () => {
      const statuses: [string, TaskStatus][] = [
        ['todo', 'todo'],
        ['doing', 'doing'],
        ['done', 'done'],
        ['blocked', 'blocked'],
        ['cancelled', 'cancelled'],
        ['needs-review', 'needs-review'],
      ];
      for (const [label, status] of statuses) {
        const input = [
          '## Tasks',
          '',
          '- [ ] **T1** — Task',
          '  - log:',
          `    - 2026-05-08 — event [${label}]`,
          '',
        ].join('\n');
        const file = parse(input);
        assert.equal(file.tasks[0]!.log[0]!.status, status, `expected ${status} for [${label}]`);
      }
    });

    it('parses priority', () => {
      const file = parse('## Tasks\n\n- [ ] **T1** — Task\n  - priority: high\n');
      assert.equal(file.tasks[0]!.priority, 'high');
    });

    it('parses due date', () => {
      const file = parse('## Tasks\n\n- [ ] **T1** — Task\n  - due: 2026-06-01\n');
      assert.equal(file.tasks[0]!.due, '2026-06-01');
    });

    it('parses assignee', () => {
      const file = parse('## Tasks\n\n- [ ] **T1** — Task\n  - assignee: alice\n');
      assert.equal(file.tasks[0]!.assignee, 'alice');
    });

    it('parses all metadata together', () => {
      const input = [
        '## Tasks',
        '',
        '- [>] **T2** — In-progress task',
        '  - deps: T1',
        '  - tags: backend, auth',
        '  - priority: high',
        '  - due: 2026-06-01',
        '  - assignee: alice',
        '  - log:',
        '    - 2026-05-08 — started',
        '',
      ].join('\n');
      const file = parse(input);
      const task = file.tasks[0]!;
      assert.equal(task.id, 'T2');
      assert.equal(task.status, 'doing');
      assert.deepEqual(task.deps, ['T1']);
      assert.deepEqual(task.tags, ['backend', 'auth']);
      assert.equal(task.priority, 'high');
      assert.equal(task.due, '2026-06-01');
      assert.equal(task.assignee, 'alice');
      assert.deepEqual(task.log, [{ date: '2026-05-08', message: 'started' }]);
    });
  });

  describe('multiple tasks', () => {
    it('parses multiple top-level tasks', () => {
      const input = [
        '## Tasks',
        '',
        '- [x] **T1** — First',
        '',
        '- [ ] **T2** — Second',
        '',
        '- [>] **T3** — Third',
        '',
      ].join('\n');
      const file = parse(input);
      assert.equal(file.tasks.length, 3);
      assert.equal(file.tasks[0]!.id, 'T1');
      assert.equal(file.tasks[1]!.id, 'T2');
      assert.equal(file.tasks[2]!.id, 'T3');
    });
  });

  describe('subtasks', () => {
    it('parses subtasks', () => {
      const input = [
        '## Tasks',
        '',
        '- [>] **T2** — Parent',
        '  - [x] **T6** — Subtask done',
        '  - [ ] **T7** — Subtask todo',
        '',
      ].join('\n');
      const file = parse(input);
      const parent = file.tasks[0]!;
      assert.equal(parent.subtasks.length, 2);
      assert.equal(parent.subtasks[0]!.id, 'T6');
      assert.equal(parent.subtasks[0]!.status, 'done');
      assert.equal(parent.subtasks[1]!.id, 'T7');
      assert.equal(parent.subtasks[1]!.status, 'todo');
    });

    it('sets parent id on subtasks', () => {
      const input = ['## Tasks', '', '- [ ] **T1** — Parent', '  - [ ] **T2** — Child', ''].join(
        '\n',
      );
      const file = parse(input);
      assert.equal(file.tasks[0]!.subtasks[0]!.parent, 'T1');
    });

    it('does not set parent on top-level tasks', () => {
      const file = parse('## Tasks\n\n- [ ] **T1** — Task\n');
      assert.equal(file.tasks[0]!.parent, undefined);
    });

    it('parses subtask metadata', () => {
      const input = [
        '## Tasks',
        '',
        '- [ ] **T1** — Parent',
        '  - [ ] **T2** — Child',
        '    - deps: T1',
        '    - tags: api',
        '',
      ].join('\n');
      const file = parse(input);
      const child = file.tasks[0]!.subtasks[0]!;
      assert.deepEqual(child.deps, ['T1']);
      assert.deepEqual(child.tags, ['api']);
    });

    it('parses subtasks separated by blank lines', () => {
      const input = [
        '## Tasks',
        '',
        '- [ ] **T1** — Parent',
        '  - [ ] **T2** — First child',
        '',
        '  - [ ] **T3** — Second child',
        '',
      ].join('\n');
      const file = parse(input);
      assert.equal(file.tasks[0]!.subtasks.length, 2);
    });

    it('parses mixed metadata and subtasks', () => {
      const input = [
        '## Tasks',
        '',
        '- [>] **T2** — Task',
        '  - deps: T1',
        '  - tags: backend',
        '  - log:',
        '    - 2026-05-08 — started',
        '  - [x] **T6** — Subtask',
        '  - [ ] **T7** — Another subtask',
        '    - deps: T6',
        '',
      ].join('\n');
      const file = parse(input);
      const task = file.tasks[0]!;
      assert.deepEqual(task.deps, ['T1']);
      assert.deepEqual(task.tags, ['backend']);
      assert.deepEqual(task.log, [{ date: '2026-05-08', message: 'started' }]);
      assert.equal(task.subtasks.length, 2);
      assert.deepEqual(task.subtasks[1]!.deps, ['T6']);
    });

    it('parses deeply nested subtasks', () => {
      const input = [
        '## Tasks',
        '',
        '- [ ] **T1** — Grandparent',
        '  - [ ] **T2** — Parent',
        '    - [ ] **T3** — Child',
        '',
      ].join('\n');
      const file = parse(input);
      const grandchild = file.tasks[0]!.subtasks[0]!.subtasks[0]!;
      assert.equal(grandchild.id, 'T3');
      assert.equal(grandchild.parent, 'T2');
    });
  });

  describe('ignores non-Tasks sections', () => {
    it('stops parsing tasks at the next ## section', () => {
      const input = [
        '# Title',
        '',
        '## Tasks',
        '',
        '- [ ] **T1** — Task',
        '',
        '## Legend',
        '[ ] todo · [>] doing · [x] done · [!] blocked · [-] cancelled · [?] needs review',
      ].join('\n');
      const file = parse(input);
      assert.equal(file.tasks.length, 1);
      assert.equal(file.title, 'Title');
    });
  });
});

// ─── serialize ────────────────────────────────────────────────────────────────

describe('serialize', () => {
  it('writes the h1 title', () => {
    const file: TaskFile = { tasks: [], title: 'My Project' };
    assert.ok(serialize(file).startsWith('# My Project\n'));
  });

  it('writes ## Tasks section', () => {
    const file: TaskFile = { tasks: [], title: 'T' };
    assert.ok(serialize(file).includes('## Tasks'));
  });

  it('serializes a task line', () => {
    const file: TaskFile = {
      tasks: [
        { deps: [], id: 'T1', log: [], status: 'todo', subtasks: [], tags: [], title: 'Do thing' },
      ],
      title: 'T',
    };
    assert.ok(serialize(file).includes('- [ ] **T1** — Do thing'));
  });

  it('serializes all status markers', () => {
    const statuses: [TaskStatus, string][] = [
      ['todo', '[ ]'],
      ['doing', '[>]'],
      ['done', '[x]'],
      ['blocked', '[!]'],
      ['cancelled', '[-]'],
      ['needs-review', '[?]'],
    ];
    for (const [status, marker] of statuses) {
      const file: TaskFile = {
        tasks: [{ deps: [], id: 'T1', log: [], status, subtasks: [], tags: [], title: 'Task' }],
        title: 'T',
      };
      assert.ok(serialize(file).includes(marker), `expected ${marker} for ${status}`);
    }
  });

  it('serializes deps', () => {
    const file: TaskFile = {
      tasks: [
        {
          deps: ['T1', 'T3'],
          id: 'T2',
          log: [],
          status: 'todo',
          subtasks: [],
          tags: [],
          title: 'Task',
        },
      ],
      title: 'T',
    };
    assert.ok(serialize(file).includes('  - deps: T1, T3'));
  });

  it('serializes tags', () => {
    const file: TaskFile = {
      tasks: [
        {
          deps: [],
          id: 'T1',
          log: [],
          status: 'todo',
          subtasks: [],
          tags: ['backend', 'auth'],
          title: 'Task',
        },
      ],
      title: 'T',
    };
    assert.ok(serialize(file).includes('  - tags: backend, auth'));
  });

  it('serializes priority', () => {
    const file: TaskFile = {
      tasks: [
        {
          deps: [],
          id: 'T1',
          log: [],
          priority: 'high',
          status: 'todo',
          subtasks: [],
          tags: [],
          title: 'Task',
        },
      ],
      title: 'T',
    };
    assert.ok(serialize(file).includes('  - priority: high'));
  });

  it('serializes due date', () => {
    const file: TaskFile = {
      tasks: [
        {
          deps: [],
          due: '2026-06-01',
          id: 'T1',
          log: [],
          status: 'todo',
          subtasks: [],
          tags: [],
          title: 'Task',
        },
      ],
      title: 'T',
    };
    assert.ok(serialize(file).includes('  - due: 2026-06-01'));
  });

  it('serializes assignee', () => {
    const file: TaskFile = {
      tasks: [
        {
          assignee: 'alice',
          deps: [],
          id: 'T1',
          log: [],
          status: 'todo',
          subtasks: [],
          tags: [],
          title: 'Task',
        },
      ],
      title: 'T',
    };
    assert.ok(serialize(file).includes('  - assignee: alice'));
  });

  it('serializes blocked', () => {
    const file: TaskFile = {
      tasks: [
        {
          blocked: 'waiting on infra',
          deps: [],
          id: 'T1',
          log: [],
          status: 'blocked',
          subtasks: [],
          tags: [],
          title: 'Task',
        },
      ],
      title: 'T',
    };
    assert.ok(serialize(file).includes('  - blocked: waiting on infra'));
  });

  it('serializes cancelReason', () => {
    const file: TaskFile = {
      tasks: [
        {
          cancelReason: 'out of scope',
          deps: [],
          id: 'T1',
          log: [],
          status: 'cancelled',
          subtasks: [],
          tags: [],
          title: 'Task',
        },
      ],
      title: 'T',
    };
    assert.ok(serialize(file).includes('  - cancelReason: out of scope'));
  });

  it('serializes log entries', () => {
    const file: TaskFile = {
      tasks: [
        {
          deps: [],
          id: 'T1',
          log: [
            { date: '2026-05-08', message: 'started' },
            { date: '2026-05-09', message: 'finished' },
          ],
          status: 'done',
          subtasks: [],
          tags: [],
          title: 'Task',
        },
      ],
      title: 'T',
    };
    const out = serialize(file);
    assert.ok(out.includes('  - log:'));
    assert.ok(out.includes('    - 2026-05-08 — started'));
    assert.ok(out.includes('    - 2026-05-09 — finished'));
  });

  it('serializes log entries with status suffix', () => {
    const file: TaskFile = {
      tasks: [
        {
          deps: [],
          id: 'T1',
          log: [
            { date: '2026-05-08', message: 'started', status: 'doing' },
            { date: '2026-05-09', message: 'blocked: waiting', status: 'blocked' },
          ],
          status: 'doing',
          subtasks: [],
          tags: [],
          title: 'Task',
        },
      ],
      title: 'T',
    };
    const out = serialize(file);
    assert.ok(out.includes('    - 2026-05-08 — started [doing]'));
    assert.ok(out.includes('    - 2026-05-09 — blocked: waiting [blocked]'));
  });

  it('omits empty deps/tags/log', () => {
    const file: TaskFile = {
      tasks: [
        { deps: [], id: 'T1', log: [], status: 'todo', subtasks: [], tags: [], title: 'Task' },
      ],
      title: 'T',
    };
    const out = serialize(file);
    assert.ok(!out.includes('deps:'));
    assert.ok(!out.includes('tags:'));
    assert.ok(!out.includes('log:'));
  });

  it('serializes subtasks with 2-space indent', () => {
    const file: TaskFile = {
      tasks: [
        {
          deps: [],
          id: 'T1',
          log: [],
          status: 'doing',
          subtasks: [
            { deps: [], id: 'T2', log: [], status: 'todo', subtasks: [], tags: [], title: 'Child' },
          ],
          tags: [],
          title: 'Parent',
        },
      ],
      title: 'T',
    };
    assert.ok(serialize(file).includes('  - [ ] **T2** — Child'));
  });

  it('serializes subtask deps with 4-space indent', () => {
    const file: TaskFile = {
      tasks: [
        {
          deps: [],
          id: 'T1',
          log: [],
          status: 'doing',
          subtasks: [
            {
              deps: ['T1'],
              id: 'T2',
              log: [],
              status: 'todo',
              subtasks: [],
              tags: [],
              title: 'Child',
            },
          ],
          tags: [],
          title: 'Parent',
        },
      ],
      title: 'T',
    };
    assert.ok(serialize(file).includes('    - deps: T1'));
  });
});

// ─── round-trip ───────────────────────────────────────────────────────────────

describe('round-trip', () => {
  const EXAMPLE = [
    '# Project Title',
    '',
    '## Tasks',
    '',
    '- [x] **T1** — Done task',
    '  - log:',
    '    - 2026-05-08 — completed',
    '',
    '- [>] **T2** — In-progress task',
    '  - deps: T1',
    '  - tags: backend, auth',
    '  - log:',
    '    - 2026-05-08 — started',
    '  - [x] **T6** — A subtask',
    '  - [ ] **T7** — Another subtask',
    '    - deps: T6',
    '',
    '- [!] **T3** — Blocked task',
    '  - deps: T2',
    '  - blocked: waiting on infra team',
    '',
    '## Legend',
    '[ ] todo · [>] doing · [x] done · [!] blocked · [-] cancelled · [?] needs review',
  ].join('\n');

  it('parse → serialize → parse preserves the TaskFile', () => {
    const first = parse(EXAMPLE);
    const second = parse(serialize(first));
    assert.deepEqual(second, first);
  });

  it('serialize → parse → serialize is idempotent', () => {
    const file = parse(EXAMPLE);
    const first = serialize(file);
    const second = serialize(parse(first));
    assert.equal(second, first);
  });

  it('parse → serialize → parse preserves log status fields', () => {
    const input = [
      '# Project Title',
      '',
      '## Tasks',
      '',
      '- [>] **T1** — Task',
      '  - log:',
      '    - 2026-05-08 — started [doing]',
      '    - 2026-05-09 — blocked: waiting [blocked]',
      '',
    ].join('\n');
    const first = parse(input);
    const second = parse(serialize(first));
    assert.deepEqual(second, first);
  });
});
