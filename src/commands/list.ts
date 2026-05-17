import type { Command } from 'commander'
import { load, flatten } from '../store.ts'
import type { TaskStatus } from '../types.ts'
import { MARKER_FROM_STATUS } from '../types.ts'
import { withErrorHandler } from '../ui.ts'

export interface ListOptions {
  status?: TaskStatus
  tag?: string
  priority?: 'high' | 'medium' | 'low'
  assignee?: string
  dueBefore?: string
  dueAfter?: string
  sort?: 'priority' | 'due'
  json?: boolean
}

const PRIORITY_WEIGHT: Record<'high' | 'medium' | 'low', number> = {
  high: 1,
  medium: 2,
  low: 3,
}

export function listTasks(filePath: string, opts: ListOptions, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  let tasks = flatten(file.tasks)

  if (opts.status) tasks = tasks.filter((t) => t.status === opts.status)
  if (opts.tag) tasks = tasks.filter((t) => t.tags.includes(opts.tag!))
  if (opts.priority) tasks = tasks.filter((t) => t.priority === opts.priority)
  if (opts.assignee) tasks = tasks.filter((t) => t.assignee === opts.assignee)
  if (opts.dueBefore) tasks = tasks.filter((t) => t.due !== undefined && t.due <= opts.dueBefore!)
  if (opts.dueAfter) tasks = tasks.filter((t) => t.due !== undefined && t.due >= opts.dueAfter!)

  if (opts.sort === 'priority') {
    tasks.sort((a, b) => {
      const wa = a.priority ? PRIORITY_WEIGHT[a.priority] : 4
      const wb = b.priority ? PRIORITY_WEIGHT[b.priority] : 4
      return wa - wb
    })
  }

  if (opts.sort === 'due') {
    tasks.sort((a, b) => {
      if (!a.due) return 1
      if (!b.due) return -1
      return a.due.localeCompare(b.due)
    })
  }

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
    .description('List tasks, optionally filtered by status, tag, priority, assignee, or due date. Without --status, filters apply across all statuses including done and cancelled.')
    .option('--status <status>', 'filter by status (todo, doing, done, blocked, cancelled, needs-review)')
    .option('--tag <tag>', 'filter by tag')
    .option('--priority <level>', 'filter by priority (high, medium, low)')
    .option('--assignee <name>', 'filter by assignee')
    .option('--due-before <date>', 'filter tasks due on or before date (YYYY-MM-DD)')
    .option('--due-after <date>', 'filter tasks due on or after date (YYYY-MM-DD)')
    .option('--sort <field>', 'sort by field (priority, due)')
    .option('--json', 'output as JSON')
    .action(withErrorHandler((filePath, opts: ListOptions) => {
      listTasks(filePath, opts)
    }))
}
