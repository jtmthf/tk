import type { Command } from 'commander'
import { load, flatten, unresolvedDeps } from '../store.ts'
import { MARKER_FROM_STATUS } from '../types.ts'
import { withErrorHandler } from '../ui.ts'

export function nextTask(filePath: string, opts: { json?: boolean }, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const all = flatten(file.tasks)

  const actionable = all.filter(
    (t) => (t.status === 'doing' || t.status === 'todo') && unresolvedDeps(file, t).length === 0,
  )

  const task = actionable.find((t) => t.status === 'doing') ?? actionable.find((t) => t.status === 'todo')

  if (opts.json) {
    out(JSON.stringify(task ?? null, null, 2))
    return
  }

  if (!task) {
    out('No actionable tasks.')
    return
  }

  out(`[${MARKER_FROM_STATUS[task.status]}] ${task.id} — ${task.title}`)
}

export function registerNext(program: Command): void {
  program
    .command('next')
    .description('Show the next actionable task (no unmet deps, status todo or doing)')
    .option('--json', 'output as JSON')
    .action(withErrorHandler((filePath, opts: { json?: boolean }) => {
      nextTask(filePath, opts)
    }))
}
