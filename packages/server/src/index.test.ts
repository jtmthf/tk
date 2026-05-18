import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createApp } from './app.ts';
import { serialize } from '@tk/core';
import type { TaskFile } from '@tk/core';

function makeFile(tasks: TaskFile['tasks'], title = 'Project'): TaskFile {
  return { tasks, title };
}

describe('GET /tasks', () => {
  it('returns an empty list for an empty file', async (t) => {
    const file = makeFile([]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks');
    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.deepEqual(body, []);
  });

  it('returns all tasks', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'First task', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
      { id: 'T2', title: 'Second task', status: 'doing', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks');
    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.length, 2);
    assert.strictEqual(body[0].id, 'T1');
    assert.strictEqual(body[1].id, 'T2');
  });

  it('filters by status', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'First', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
      { id: 'T2', title: 'Second', status: 'doing', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks?status=doing');
    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.length, 1);
    assert.strictEqual(body[0].id, 'T2');
  });

  it('searches by query', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Build API', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
      { id: 'T2', title: 'Write docs', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks?q=API');
    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.length, 1);
    assert.strictEqual(body[0].id, 'T1');
  });
});

describe('POST /tasks', () => {
  it('creates a task', async (t) => {
    const file = makeFile([]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    const writes: string[] = [];
    t.mock.method(fs, 'writeFileSync', (_path: string, data: string) => {
      writes.push(data);
    });

    const app = createApp();
    const res = await app.request('/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'New task' }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json() as any;
    assert.strictEqual(body.title, 'New task');
    assert.ok(body.id);
    assert.strictEqual(writes.length, 1);
  });

  it('requires title', async (t) => {
    const file = makeFile([]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json() as any;
    assert.strictEqual(body.error, 'BadRequest');
  });
});

describe('GET /tasks/:id', () => {
  it('returns a task', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Task one', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks/T1');
    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.id, 'T1');
  });

  it('returns 404 for missing task', async (t) => {
    const file = makeFile([]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks/T99');
    assert.strictEqual(res.status, 404);
    const body = await res.json() as any;
    assert.strictEqual(body.error, 'TaskNotFound');
  });
});

describe('PATCH /tasks/:id', () => {
  it('updates a task', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Task one', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks/T1', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Updated title' }),
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.title, 'Updated title');
  });
});

describe('DELETE /tasks/:id', () => {
  it('deletes a task', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Task one', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks/T1', { method: 'DELETE' });
    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.id, 'T1');
  });
});

describe('POST /tasks/:id/start', () => {
  it('starts a task', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Task one', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks/T1/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.status, 'doing');
  });
});

describe('POST /tasks/:id/done', () => {
  it('completes a task', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Task one', status: 'doing', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks/T1/done', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.status, 'done');
  });
});

describe('POST /tasks/:id/block', () => {
  it('blocks a task with reason', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Task one', status: 'doing', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks/T1/block', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'waiting on infra' }),
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.status, 'blocked');
    assert.strictEqual(body.blocked, 'waiting on infra');
  });

  it('requires reason', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Task one', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks/T1/block', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json() as any;
    assert.strictEqual(body.error, 'BadRequest');
  });
});

describe('POST /tasks/:id/log', () => {
  it('adds a log entry', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Task one', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/tasks/T1/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Started work' }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json() as any;
    assert.strictEqual(body.message, 'Started work');
  });
});

describe('GET /next', () => {
  it('returns the next actionable task', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Task one', status: 'todo', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/next');
    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.id, 'T1');
  });

  it('returns null when no actionable tasks', async (t) => {
    const file = makeFile([
      { id: 'T1', title: 'Task one', status: 'done', deps: [], tags: [], log: [], subtasks: [] },
    ]);
    const content = serialize(file);

    t.mock.method(fs, 'existsSync', () => true);
    t.mock.method(fs, 'readFileSync', () => content);
    t.mock.method(fs, 'writeFileSync', () => {});

    const app = createApp();
    const res = await app.request('/next');
    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body, null);
  });
});

describe('GET /health', () => {
  it('returns ok', async () => {
    const app = createApp();
    const res = await app.request('/health');
    assert.strictEqual(res.status, 200);
    const body = await res.json() as any;
    assert.strictEqual(body.status, 'ok');
  });
});
