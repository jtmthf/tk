import type { Command } from 'commander'
import { load, flatten } from '../store.js'
import { MARKER_FROM_STATUS } from '../types.js'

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
    .description('Full-text search across task titles and log entries')
    .option('--json', 'output as JSON')
    .action((query: string, opts: { json?: boolean }) => {
      try {
        searchTasks(process.env['_TK_FILE']!, query, opts)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
