import type { Command } from 'commander'
import { load, flatten } from '../store.ts'
import { MARKER_FROM_STATUS } from '../types.ts'
import { withErrorHandler } from '../ui.ts'

export function searchTasks(filePath: string, query: string, opts: { json?: boolean }, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const q = query.toLowerCase()

  const matches = flatten(file.tasks).filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.log.some((e) => e.message.toLowerCase().includes(q)),
  )

  if (opts.json) {
    out(JSON.stringify(matches, null, 2))
    return
  }

  if (matches.length === 0) {
    out('No matches.')
    return
  }

  for (const t of matches) {
    out(`[${MARKER_FROM_STATUS[t.status]}] ${t.id} — ${t.title}`)
  }
}

export function registerSearch(program: Command): void {
  program
    .command('search <query>')
    .description('Case-insensitive substring search across task titles and log entry messages')
    .option('--json', 'output as JSON')
    .action(withErrorHandler((filePath, query: string, opts: { json?: boolean }) => {
      searchTasks(filePath, query, opts)
    }))
}
