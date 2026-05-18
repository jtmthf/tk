import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, computePlan, toDOT, toMermaid, transitiveDeps } from './graph.ts';
import type { Task } from './types.ts';

function makeTask(overrides: Partial<Task> & Pick<Task, 'id'>): Task {
  return {
    deps: [],
    log: [],
    status: 'todo',
    subtasks: [],
    tags: [],
    title: 'Task',
    ...overrides,
  };
}

// ─── buildGraph ──────────────────────────────────────────────────────────────

describe('buildGraph', () => {
  it('returns empty graph for no tasks', () => {
    const { graph, warnings } = buildGraph([]);
    assert.equal(graph.nodes.size, 0);
    assert.deepEqual(warnings, []);
  });

  it('single node with no deps has in-degree 0', () => {
    const t1 = makeTask({ id: 'T1' });
    const { graph, warnings } = buildGraph([t1]);
    assert.equal(graph.inDegree.get('T1'), 0);
    assert.equal(graph.forward.get('T1')!.size, 0);
    assert.deepEqual(warnings, []);
  });

  it('chain T1->T2: T2 has in-degree 1', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const { graph } = buildGraph([t1, t2]);
    assert.equal(graph.inDegree.get('T1'), 0);
    assert.equal(graph.inDegree.get('T2'), 1);
    assert.ok(graph.forward.get('T1')!.has('T2'));
  });

  it('done dep does not count toward in-degree', () => {
    const t1 = makeTask({ id: 'T1', status: 'done' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const { graph } = buildGraph([t1, t2]);
    assert.equal(graph.inDegree.get('T2'), 0);
  });

  it('cancelled dep does not count toward in-degree', () => {
    const t1 = makeTask({ id: 'T1', status: 'cancelled' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const { graph } = buildGraph([t1, t2]);
    assert.equal(graph.inDegree.get('T2'), 0);
  });

  it('diamond dependency has correct structure', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ deps: ['T1'], id: 'T3' });
    const t4 = makeTask({ deps: ['T2', 'T3'], id: 'T4' });
    const { graph } = buildGraph([t1, t2, t3, t4]);
    assert.equal(graph.inDegree.get('T1'), 0);
    assert.equal(graph.inDegree.get('T2'), 1);
    assert.equal(graph.inDegree.get('T3'), 1);
    assert.equal(graph.inDegree.get('T4'), 2);
    assert.ok(graph.forward.get('T1')!.has('T2'));
    assert.ok(graph.forward.get('T1')!.has('T3'));
    assert.ok(graph.forward.get('T2')!.has('T4'));
    assert.ok(graph.forward.get('T3')!.has('T4'));
  });

  it('reports dangling deps as warnings', () => {
    const t1 = makeTask({ deps: ['T99'], id: 'T1' });
    const { graph, warnings } = buildGraph([t1]);
    assert.equal(graph.inDegree.get('T1')!, 1);
    assert.equal(warnings.length, 1);
    assert.ok(warnings[0]!.includes('T99'));
  });
});

// ─── transitiveDeps ──────────────────────────────────────────────────────────

describe('transitiveDeps', () => {
  it('returns just the target when there are no deps', () => {
    const t1 = makeTask({ id: 'T1' });
    const result = transitiveDeps([t1], 'T1');
    assert.deepEqual(result, new Set(['T1']));
  });

  it('includes direct dependencies', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const result = transitiveDeps([t1, t2], 'T2');
    assert.deepEqual(result, new Set(['T2', 'T1']));
  });

  it('includes chained dependencies', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ deps: ['T2'], id: 'T3' });
    const result = transitiveDeps([t1, t2, t3], 'T3');
    assert.deepEqual(result, new Set(['T3', 'T2', 'T1']));
  });

  it('handles diamond dependencies', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ deps: ['T1'], id: 'T3' });
    const t4 = makeTask({ deps: ['T2', 'T3'], id: 'T4' });
    const result = transitiveDeps([t1, t2, t3, t4], 'T4');
    assert.deepEqual(result, new Set(['T4', 'T2', 'T3', 'T1']));
  });
});

// ─── computePlan ─────────────────────────────────────────────────────────────

describe('computePlan', () => {
  it('empty tasks returns empty result', () => {
    const result = computePlan([]);
    assert.deepEqual(result.waves, []);
    assert.deepEqual(result.criticalPath, []);
    assert.equal(result.hasCycles, false);
  });

  it('single task with no deps is in wave 0', () => {
    const t1 = makeTask({ id: 'T1' });
    const result = computePlan([t1]);
    assert.equal(result.waves.length, 1);
    assert.equal(result.waves[0]!.wave, 0);
    assert.deepEqual(
      result.waves[0]!.tasks.map((t) => t.id),
      ['T1'],
    );
    assert.deepEqual(result.criticalPath, ['T1']);
    assert.equal(result.hasCycles, false);
  });

  it('chain of 3 tasks produces 3 waves', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ deps: ['T2'], id: 'T3' });
    const result = computePlan([t1, t2, t3]);
    assert.equal(result.waves.length, 3);
    assert.deepEqual(
      result.waves[0]!.tasks.map((t) => t.id),
      ['T1'],
    );
    assert.deepEqual(
      result.waves[1]!.tasks.map((t) => t.id),
      ['T2'],
    );
    assert.deepEqual(
      result.waves[2]!.tasks.map((t) => t.id),
      ['T3'],
    );
    assert.deepEqual(result.criticalPath, ['T1', 'T2', 'T3']);
  });

  it('diamond dependency has parallel middle wave', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ deps: ['T1'], id: 'T3' });
    const t4 = makeTask({ deps: ['T2', 'T3'], id: 'T4' });
    const result = computePlan([t1, t2, t3, t4]);
    assert.equal(result.waves.length, 3);
    assert.deepEqual(
      result.waves[0]!.tasks.map((t) => t.id),
      ['T1'],
    );
    assert.deepEqual(result.waves[1]!.tasks.map((t) => t.id).toSorted(), ['T2', 'T3']);
    assert.deepEqual(
      result.waves[2]!.tasks.map((t) => t.id),
      ['T4'],
    );
    assert.equal(result.criticalPath.length, 3);
  });

  it('done tasks appear but do not block', () => {
    const t1 = makeTask({ id: 'T1', status: 'done' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const result = computePlan([t1, t2]);
    assert.equal(result.waves.length, 1);
    assert.deepEqual(
      result.waves[0]!.tasks.map((t) => t.id),
      ['T1', 'T2'],
    );
    assert.deepEqual(result.criticalPath, ['T2']);
  });

  it('detects self-dependency as cycle', () => {
    const t1 = makeTask({ deps: ['T1'], id: 'T1' });
    const result = computePlan([t1]);
    assert.equal(result.hasCycles, true);
    assert.equal(result.cycles.length, 1);
    assert.deepEqual(result.cycles[0], ['T1', 'T1']);
  });

  it('detects 2-node cycle', () => {
    const t1 = makeTask({ deps: ['T2'], id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const result = computePlan([t1, t2]);
    assert.equal(result.hasCycles, true);
    assert.equal(result.cycles.length, 1);
    assert.deepEqual(result.cycles[0], ['T1', 'T2', 'T1']);
  });

  it('detects 3-node cycle', () => {
    const t1 = makeTask({ deps: ['T3'], id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ deps: ['T2'], id: 'T3' });
    const result = computePlan([t1, t2, t3]);
    assert.equal(result.hasCycles, true);
    assert.equal(result.cycles.length, 1);
    assert.deepEqual(result.cycles[0], ['T1', 'T3', 'T2', 'T1']);
  });

  it('cycle with unrelated DAG still reports cycle', () => {
    const t1 = makeTask({ deps: ['T2'], id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ id: 'T3' });
    const result = computePlan([t1, t2, t3]);
    assert.equal(result.hasCycles, true);
    assert.equal(result.waves.length, 0);
  });

  it('target mode filters to subgraph', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ id: 'T3' });
    const result = computePlan([t1, t2, t3], 'T2');
    assert.equal(result.waves.length, 2);
    assert.deepEqual(
      result.waves[0]!.tasks.map((t) => t.id),
      ['T1'],
    );
    assert.deepEqual(
      result.waves[1]!.tasks.map((t) => t.id),
      ['T2'],
    );
    assert.deepEqual(result.criticalPath, ['T1', 'T2']);
  });

  it('reports dangling deps as warnings without blocking valid plan', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1', 'T99'], id: 'T2' });
    const result = computePlan([t1, t2]);
    assert.equal(result.hasCycles, false);
    assert.equal(result.warnings.length, 1);
    assert.ok(result.warnings[0]!.includes('T99'));
    // T2 is permanently blocked by dangling dep, so only T1 is in waves
    assert.deepEqual(
      result.waves[0]!.tasks.map((t) => t.id),
      ['T1'],
    );
    assert.equal(result.waves.length, 1);
  });

  it('critical path excludes done tasks', () => {
    const t1 = makeTask({ id: 'T1', status: 'done' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ deps: ['T2'], id: 'T3' });
    const result = computePlan([t1, t2, t3]);
    assert.deepEqual(result.criticalPath, ['T2', 'T3']);
  });

  it('all tasks done results in empty critical path', () => {
    const t1 = makeTask({ id: 'T1', status: 'done' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2', status: 'done' });
    const result = computePlan([t1, t2]);
    assert.deepEqual(result.criticalPath, []);
  });
});

// ─── toDOT ───────────────────────────────────────────────────────────────────

describe('toDOT', () => {
  it('produces valid DOT for single task', () => {
    const t1 = makeTask({ id: 'T1', title: 'Design API' });
    const dot = toDOT([t1], []);
    assert.ok(dot.includes('digraph'));
    assert.ok(dot.includes('T1'));
    assert.ok(dot.includes('Design API'));
  });

  it('includes edges between tasks', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const dot = toDOT([t1, t2], []);
    assert.ok(dot.includes('T1 -> T2'));
  });

  it('highlights critical path edges in red', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const t3 = makeTask({ deps: ['T1'], id: 'T3' });
    const dot = toDOT([t1, t2, t3], ['T1', 'T2']);
    assert.ok(dot.includes('T1 -> T2 [color=red, penwidth=2]'));
    assert.ok(dot.includes('T1 -> T3;'));
  });

  it('escapes quotes in labels', () => {
    const t1 = makeTask({ id: 'T1', title: 'Say "hello"' });
    const dot = toDOT([t1], []);
    assert.ok(dot.includes(String.raw`Say \"hello\"`));
  });
});

// ─── toMermaid ───────────────────────────────────────────────────────────────

describe('toMermaid', () => {
  it('produces valid mermaid for single task', () => {
    const t1 = makeTask({ id: 'T1', title: 'Design API' });
    const mmd = toMermaid([t1], []);
    assert.ok(mmd.includes('graph TD'));
    assert.ok(mmd.includes('T1'));
    assert.ok(mmd.includes('Design API'));
  });

  it('includes edges between tasks', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const mmd = toMermaid([t1, t2], []);
    assert.ok(mmd.includes('T1 --> T2'));
  });

  it('annotates critical path in comments', () => {
    const t1 = makeTask({ id: 'T1' });
    const t2 = makeTask({ deps: ['T1'], id: 'T2' });
    const mmd = toMermaid([t1, t2], ['T1', 'T2']);
    assert.ok(mmd.includes('%% Critical path: T1 → T2'));
  });
});
