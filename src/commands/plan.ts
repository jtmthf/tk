import type { Command } from 'commander'
import chalk from 'chalk'
import { load, flatten, requireTask } from '../store.ts'
import { MARKER_FROM_STATUS } from '../types.ts'
import { withErrorHandler } from '../ui.ts'
import { computePlan, transitiveDeps, toDOT, toMermaid } from '../graph.ts'

export interface PlanOptions {
  json?: boolean
  dot?: boolean
  mermaid?: boolean
}

export function planTask(
  filePath: string,
  id: string | undefined,
  opts: PlanOptions,
  out: (s: string) => void = console.log,
): void {
  const file = load(filePath)
  const allTasks = flatten(file.tasks)

  // Resolve target task if id provided
  let workingTasks = allTasks
  let targetTask = null
  if (id !== undefined) {
    targetTask = requireTask(file, id)
    const reachable = transitiveDeps(allTasks, id)
    workingTasks = allTasks.filter((t) => reachable.has(t.id))
  }

  // Compute plan
  const result = computePlan(allTasks, id)

  // ── DOT output ─────────────────────────────────────────────────────────────
  if (opts.dot) {
    const dot = toDOT(workingTasks, result.criticalPath, id)
    if (result.hasCycles) {
      const cycleComment = result.cycles
        .map((c) => `// ⚠ Cycle detected: ${c.join(' → ')}`)
        .join('\n')
      out(`${cycleComment}\n${dot}`)
    } else {
      out(dot)
    }
    return
  }

  // ── Mermaid output ─────────────────────────────────────────────────────────
  if (opts.mermaid) {
    const mmd = toMermaid(workingTasks, result.criticalPath, id)
    if (result.hasCycles) {
      const cycleComment = result.cycles
        .map((c) => `%% ⚠ Cycle detected: ${c.join(' → ')}`)
        .join('\n')
      out(`${cycleComment}\n${mmd}`)
    } else {
      out(mmd)
    }
    return
  }

  // ── JSON output ──────────────────────────────────────────────────────────
  if (opts.json) {
    out(
      JSON.stringify(
        {
          mode: id ? 'task' : 'project',
          targetId: id ?? null,
          hasCycles: result.hasCycles,
          cycles: result.cycles,
          criticalPath: result.criticalPath,
          waves: result.waves.map((w) => ({
            wave: w.wave,
            tasks: w.tasks,
          })),
          warnings: result.warnings,
          totalTasks: workingTasks.length,
        },
        null,
        2,
      ),
    )
    return
  }

  // ── Text output ────────────────────────────────────────────────────────────

  // Header
  if (id && targetTask) {
    out(chalk.bold(`## Plan to reach ${id} — ${targetTask.title}`))
  } else {
    out(chalk.bold(`## Execution Plan — ${file.title}`))
  }
  out('')

  if (workingTasks.length === 0) {
    out('  No tasks found.')
    return
  }

  // Cycles
  if (result.hasCycles) {
    out(chalk.red('  ⚠ Cannot compute plan — circular dependencies detected'))
    out('')
    for (const cycle of result.cycles) {
      out(`  Cycle: ${cycle.join(' → ')}`)
    }
    out('')
    out('  Resolve the cycle before a plan can be generated.')
    return
  }

  // Warnings
  if (result.warnings.length > 0) {
    for (const warning of result.warnings) {
      out(chalk.yellow(`  ⚠ ${warning}`))
    }
    out('')
  }

  // Critical path
  if (result.criticalPath.length > 0) {
    const pathStr = result.criticalPath.join(' → ')
    out(`  Critical path: ${pathStr}   (${result.criticalPath.length} tasks)`)
    out('')
  } else {
    out('  Critical path: none   (all tasks complete)')
    out('')
  }

  // Waves
  for (const wave of result.waves) {
    const waveLabel =
      wave.wave === 0 ? `Wave ${wave.wave} (ready now)` : `Wave ${wave.wave}`
    const separator = `── ${waveLabel} `.padEnd(60, '─')
    out(`  ${separator}`)

    for (const task of wave.tasks) {
      const marker = MARKER_FROM_STATUS[task.status]
      const line = `[${marker}] ${task.id} — ${task.title}`
      const depInfo = task.deps.length > 0 ? `deps: ${task.deps.join(', ')}` : ''

      if (depInfo) {
        const padding = ' '.repeat(Math.max(1, 38 - line.length))
        out(`  ${line}${padding}${depInfo}`)
      } else {
        out(`  ${line}`)
      }
    }
    out('')
  }
}

export function registerPlan(program: Command): void {
  program
    .command('plan [id]')
    .description('Compute the optimal execution plan for the project or a specific task')
    .option('--json', 'output as JSON')
    .option('--dot', 'output as Graphviz DOT diagram')
    .option('--mermaid', 'output as Mermaid diagram')
    .action(
      withErrorHandler((filePath, id: string | undefined, opts: PlanOptions) => {
        planTask(filePath, id, opts)
      }),
    )
}
