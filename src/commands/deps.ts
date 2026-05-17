import type { Command } from 'commander'
import { load, findById, flatten } from '../store.js'
import { MARKER_FROM_STATUS } from '../types.js'

export function depsTask(filePath: string, id: string, opts: { json?: boolean }, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = findById(file, id)
  if (!task) throw new Error(`Task not found: ${id}`)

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
    .action((id: string, opts: { json?: boolean }) => {
      try {
        depsTask(process.env['_TK_FILE']!, id, opts)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
