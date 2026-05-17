import type { Command } from 'commander'
import { load, flatten } from '../store.js'
import type { TaskStatus } from '../types.js'
import { MARKER_FROM_STATUS } from '../types.js'

export interface ListOptions {
  status?: TaskStatus
  tag?: string
  json?: boolean
}

export function listTasks(filePath: string, opts: ListOptions, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  let tasks = flatten(file.tasks)

  if (opts.status) tasks = tasks.filter((t) => t.status === opts.status)
  if (opts.tag) tasks = tasks.filter((t) => t.tags.includes(opts.tag!))

  if (opts.json) {
    out(JSON.stringify(tasks, null, 2))
    return
  }

  if (tasks.length === 0) {
    out('No tasks found.')
    return
  }

  for (const t of tasks) {
    out(`[${MARKER_FROM_STATUS[t.status]}] ${t.id} — ${t.title}`)
  }
}

export function registerList(program: Command): void {
  program
    .command('list')
    .description('List tasks, optionally filtered by status or tag')
    .option('--status <status>', 'filter by status (todo, doing, done, blocked, cancelled, needs-review)')
    .option('--tag <tag>', 'filter by tag')
    .option('--json', 'output as JSON')
    .action((opts: ListOptions) => {
      try {
        listTasks(process.env['_TK_FILE']!, opts)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
