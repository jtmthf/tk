import type { Command } from 'commander'
import { load, requireTask, flatten } from '../store.ts'
import { MARKER_FROM_STATUS } from '../types.ts'
import { withErrorHandler } from '../ui.ts'

export function depsTask(filePath: string, id: string, opts: { json?: boolean }, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = requireTask(file, id)

  const all = flatten(file.tasks)
  const deps = task.deps.map((depId) => all.find((t) => t.id === depId)).filter(Boolean) as typeof all
  const requiredBy = all.filter((t) => t.deps.includes(id))

  if (opts.json) {
    out(JSON.stringify({ task, deps, requiredBy }, null, 2))
    return
  }

  out(`${id} — ${task.title}`)
  out('')
  out('  depends on:')
  if (deps.length === 0) {
    out('    (none)')
  } else {
    for (const d of deps) out(`    [${MARKER_FROM_STATUS[d.status]}] ${d.id} — ${d.title}`)
  }
  out('')
  out('  required by:')
  if (requiredBy.length === 0) {
    out('    (none)')
  } else {
    for (const r of requiredBy) out(`    [${MARKER_FROM_STATUS[r.status]}] ${r.id} — ${r.title}`)
  }
}

export function registerDeps(program: Command): void {
  program
    .command('deps <id>')
    .description("Show what's blocking <id> and what <id> blocks")
    .option('--json', 'output as JSON')
    .action(withErrorHandler((filePath, id: string, opts: { json?: boolean }) => {
      depsTask(filePath, id, opts)
    }))
}
