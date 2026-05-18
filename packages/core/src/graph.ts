import type { Task } from './types.ts';

export interface Graph {
  nodes: Map<string, Task>;
  forward: Map<string, Set<string>>; // DepId -> Set<dependentId>  (A blocks B means edge A->B)
  inDegree: Map<string, number>;
  danglingDeps: Map<string, string[]>; // TaskId -> missing depIds
}

export interface Wave {
  wave: number;
  tasks: Task[];
}

export interface PlanResult {
  waves: Wave[];
  criticalPath: string[];
  hasCycles: boolean;
  cycles: string[][];
  warnings: string[];
}

// DOT output status styling
const DOT_STATUS_ATTRS: Record<
  string,
  { color?: string; fontcolor?: string; style?: string; fillcolor?: string }
> = {
  blocked: { color: 'red', fontcolor: 'red' },
  cancelled: { color: 'gray', fontcolor: 'gray', style: 'dashed,rounded' },
  doing: { color: 'blue', fontcolor: 'blue' },
  done: {
    color: 'darkgreen',
    fillcolor: '#e8f5e9',
    fontcolor: 'darkgreen',
    style: 'filled,rounded',
  },
  'needs-review': { color: 'darkorange', fontcolor: 'darkorange' },
  todo: {},
};

/** Build a dependency graph from a flat task list.
 *  done/cancelled tasks do not contribute to in-degree (their dependents are unblocked).
 *  Non-existent deps are tracked as dangling and count toward in-degree (task is permanently blocked). */
export function buildGraph(tasks: Task[]): { graph: Graph; warnings: string[] } {
  const nodes = new Map<string, Task>();
  const forward = new Map<string, Set<string>>();
  const inDegree = new Map<string, number>();
  const danglingDeps = new Map<string, string[]>();
  const warnings: string[] = [];

  // Initialize all nodes
  for (const task of tasks) {
    nodes.set(task.id, task);
    forward.set(task.id, new Set());
    inDegree.set(task.id, 0);
  }

  // Build edges and in-degree counts
  for (const task of tasks) {
    for (const depId of task.deps) {
      if (!nodes.has(depId)) {
        warnings.push(`${task.id} depends on non-existent task ${depId}`);
        const existing = danglingDeps.get(task.id);
        if (existing) {
          existing.push(depId);
        } else {
          danglingDeps.set(task.id, [depId]);
        }
        inDegree.set(task.id, (inDegree.get(task.id) ?? 0) + 1);
        continue;
      }

      const dep = nodes.get(depId)!;
      if (dep.status !== 'done' && dep.status !== 'cancelled') {
        inDegree.set(task.id, (inDegree.get(task.id) ?? 0) + 1);
      }
      forward.get(depId)!.add(task.id);
    }
  }

  return { graph: { danglingDeps, forward, inDegree, nodes }, warnings };
}

/** Find all tasks that a target task transitively depends on (including the target itself). */
export function transitiveDeps(tasks: Task[], targetId: string): Set<string> {
  const all = new Map(tasks.map((t) => [t.id, t]));
  const result = new Set<string>();
  const queue = [targetId];

  while (queue.length > 0) {
    const id = queue.shift()!;
    const task = all.get(id);
    if (!task) {
      continue;
    }

    result.add(id);

    for (const depId of task.deps) {
      if (!result.has(depId) && all.has(depId)) {
        queue.push(depId);
      }
    }
  }

  return result;
}

/** Detect a single cycle using DFS with color marking.
 *  Only considers nodes that have no dangling deps. */
function detectCycle(graph: Graph): string[] | null {
  const WHITE = 'white';
  const GRAY = 'gray';
  const BLACK = 'black';
  const color = new Map<string, string>();
  const parent = new Map<string, string | null>();
  const validNodes = new Set<string>();

  for (const [id] of graph.nodes) {
    if (!graph.danglingDeps.has(id)) {
      validNodes.add(id);
      color.set(id, WHITE);
      parent.set(id, null);
    }
  }

  function dfs(node: string): string[] | null {
    color.set(node, GRAY);

    const task = graph.nodes.get(node)!;
    for (const depId of task.deps) {
      if (!validNodes.has(depId)) {
        continue;
      }

      const depColor = color.get(depId)!;
      if (depColor === GRAY) {
        // Cycle found — trace path from node back to depId, then reverse
        const path: string[] = [];
        let current = node;
        while (current !== depId) {
          path.push(current);
          const p = parent.get(current);
          if (!p) {
            break;
          }
          current = p;
        }
        const cycle = [depId, ...path.toReversed(), depId];
        return cycle;
      }

      if (depColor === WHITE) {
        parent.set(depId, node);
        const cycle = dfs(depId);
        if (cycle) {
          return cycle;
        }
      }
    }

    color.set(node, BLACK);
    return null;
  }

  for (const node of validNodes) {
    if (color.get(node) === WHITE) {
      const cycle = dfs(node);
      if (cycle) {
        return cycle;
      }
    }
  }

  return null;
}

/** Compute the critical path (longest chain of non-done tasks) through a topologically-ordered task list.
 *  done/cancelled tasks are excluded from the path entirely. */
function computeCriticalPath(graph: Graph, topoOrder: Task[]): string[] {
  const dist = new Map<string, number>();
  const pred = new Map<string, string | null>();

  for (const task of topoOrder) {
    if (task.status === 'done' || task.status === 'cancelled') {
      dist.set(task.id, 0);
      pred.set(task.id, null);
      continue;
    }

    let maxDist = 0;
    let bestPred: string | null = null;

    for (const depId of task.deps) {
      const dep = graph.nodes.get(depId);
      if (!dep) {
        continue;
      }
      if (dep.status === 'done' || dep.status === 'cancelled') {
        continue;
      }

      const depDist = dist.get(depId) ?? 0;
      if (depDist + 1 > maxDist) {
        maxDist = depDist + 1;
        bestPred = depId;
      }
    }

    dist.set(task.id, maxDist + 1);
    pred.set(task.id, bestPred);
  }

  let endNode: string | null = null;
  let maxPathLength = 0;
  for (const [id, d] of dist) {
    const task = graph.nodes.get(id)!;
    if (task.status === 'done' || task.status === 'cancelled') {
      continue;
    }
    if (d > maxPathLength) {
      maxPathLength = d;
      endNode = id;
    }
  }

  const criticalPath: string[] = [];
  while (endNode) {
    criticalPath.unshift(endNode);
    endNode = pred.get(endNode) ?? null;
  }

  return criticalPath;
}

/** Compute the execution plan for a set of tasks.
 *  If targetId is provided, only the target and its transitive dependencies are considered. */
export function computePlan(tasks: Task[], targetId?: string): PlanResult {
  // 1. Filter to subgraph if target specified
  let workingTasks = tasks;
  if (targetId) {
    const reachable = transitiveDeps(tasks, targetId);
    workingTasks = tasks.filter((t) => reachable.has(t.id));
  }

  if (workingTasks.length === 0) {
    return { criticalPath: [], cycles: [], hasCycles: false, warnings: [], waves: [] };
  }

  // 2. Build graph
  const { graph, warnings } = buildGraph(workingTasks);

  // 3. Kahn's algorithm layered into waves
  const waves: Wave[] = [];
  const processed = new Set<string>();
  const queue: string[] = [];

  for (const [id, degree] of graph.inDegree) {
    if (degree === 0) {
      queue.push(id);
    }
  }

  let waveNum = 0;
  while (queue.length > 0) {
    const currentWaveIds: string[] = [];

    for (const id of queue) {
      currentWaveIds.push(id);
      processed.add(id);
    }

    waves.push({
      tasks: currentWaveIds.map((id) => graph.nodes.get(id)!),
      wave: waveNum,
    });

    const nextQueue: string[] = [];
    for (const id of currentWaveIds) {
      for (const dependentId of graph.forward.get(id) ?? []) {
        const newDegree = (graph.inDegree.get(dependentId) ?? 0) - 1;
        graph.inDegree.set(dependentId, newDegree);
        if (newDegree === 0 && !processed.has(dependentId)) {
          nextQueue.push(dependentId);
        }
      }
    }

    queue.length = 0;
    queue.push(...nextQueue);
    waveNum++;
  }

  // 4. Check remaining unprocessed tasks
  const remaining = [...graph.nodes.keys()].filter((id) => !processed.has(id));
  const cycleTasks = remaining.filter((id) => !graph.danglingDeps.has(id));

  const cycles: string[][] = [];
  if (cycleTasks.length > 0) {
    const cycle = detectCycle(graph);
    if (cycle) {
      cycles.push(cycle);
    }
  }

  if (cycles.length > 0) {
    return { criticalPath: [], cycles, hasCycles: true, warnings, waves: [] };
  }

  // 5. Compute critical path
  const topoOrder = waves.flatMap((w) => w.tasks);
  const criticalPath = computeCriticalPath(graph, topoOrder);

  return { criticalPath, cycles: [], hasCycles: false, warnings, waves };
}

/** Generate a Graphviz DOT representation of the dependency graph.
 *  Critical path edges are highlighted in red. */
export function toDOT(tasks: Task[], criticalPath: string[], targetId?: string): string {
  const all = new Map(tasks.map((t) => [t.id, t]));
  const lines: string[] = [];

  const title = targetId ? `Subgraph for ${targetId}` : 'Task Dependency Graph';
  lines.push(`digraph "${title.replaceAll('"', String.raw`\"`)}" {`);
  lines.push('  rankdir=TB;');
  lines.push('  node [shape=box, style=rounded, fontname="monospace"];');
  lines.push('');

  // Build critical path edge set
  const criticalEdgeSet = new Set<string>();
  for (let i = 0; i < criticalPath.length - 1; i++) {
    criticalEdgeSet.add(`${criticalPath[i]}->${criticalPath[i + 1]}`);
  }

  // Nodes
  for (const task of tasks) {
    const marker =
      task.status === 'todo'
        ? ' '
        : task.status === 'doing'
          ? '>'
          : task.status === 'done'
            ? 'x'
            : task.status === 'blocked'
              ? '!'
              : task.status === 'cancelled'
                ? '-'
                : '?';
    const label = `[${marker}] ${task.id} — ${task.title.replaceAll('"', String.raw`\"`)}`;
    const attrs = DOT_STATUS_ATTRS[task.status] ?? {};
    const attrParts: string[] = [`label="${label}"`];
    if (attrs.color) {
      attrParts.push(`color="${attrs.color}"`);
    }
    if (attrs.fontcolor) {
      attrParts.push(`fontcolor="${attrs.fontcolor}"`);
    }
    if (attrs.style) {
      attrParts.push(`style="${attrs.style}"`);
    }
    if (attrs.fillcolor) {
      attrParts.push(`fillcolor="${attrs.fillcolor}"`);
    }
    lines.push(`  ${task.id} [${attrParts.join(', ')}];`);
  }

  lines.push('');

  // Edges
  for (const task of tasks) {
    for (const depId of task.deps) {
      if (!all.has(depId)) {
        continue;
      }
      const edgeKey = `${depId}->${task.id}`;
      if (criticalEdgeSet.has(edgeKey)) {
        lines.push(`  ${depId} -> ${task.id} [color=red, penwidth=2];`);
      } else {
        lines.push(`  ${depId} -> ${task.id};`);
      }
    }
  }

  lines.push('}');
  return lines.join('\n');
}

/** Generate a Mermaid diagram of the dependency graph.
 *  The critical path is annotated as a comment above the relevant edges. */
export function toMermaid(tasks: Task[], criticalPath: string[], targetId?: string): string {
  const all = new Map(tasks.map((t) => [t.id, t]));
  const lines: string[] = [];

  const direction = targetId ? `TD` : `TD`;
  lines.push(`graph ${direction}`);
  lines.push('');

  // Nodes
  for (const task of tasks) {
    const marker =
      task.status === 'todo'
        ? ' '
        : task.status === 'doing'
          ? '>'
          : task.status === 'done'
            ? 'x'
            : task.status === 'blocked'
              ? '!'
              : task.status === 'cancelled'
                ? '-'
                : '?';
    const label = `[${marker}] ${task.id} — ${task.title}`;
    lines.push(`    ${task.id}["${label.replaceAll('"', String.raw`\"`)}"]`);
  }

  lines.push('');

  // Critical path annotation
  if (criticalPath.length > 0) {
    lines.push(`    %% Critical path: ${criticalPath.join(' → ')}`);
    lines.push('    %% These edges form the longest sequential dependency chain');
    lines.push('');
  }

  // Edges
  for (const task of tasks) {
    for (const depId of task.deps) {
      if (!all.has(depId)) {
        continue;
      }
      lines.push(`    ${depId} --> ${task.id}`);
    }
  }

  return lines.join('\n');
}
