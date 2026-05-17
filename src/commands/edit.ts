import type { Command } from 'commander'
import { load, save, requireTask, unresolvedDeps } from '../store.ts'
import { withErrorHandler } from '../ui.ts'

export interface EditOptions {
  title?: string
  deps?: string
  tags?: string
  addDeps?: string
  removeDeps?: string
  addTags?: string
  removeTags?: string
  priority?: 'high' | 'medium' | 'low'
  clearPriority?: boolean
  due?: string
  clearDue?: boolean
  assignee?: string
  clearAssignee?: boolean
}

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

function csvList(s: string): string[] {
  return s.split(',').map((x) => x.trim()).filter(Boolean)
}

function dedup(arr: string[]): string[] {
  return [...new Set(arr)]
}

export function editTask(filePath: string, id: string, opts: EditOptions, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = requireTask(file, id)

  if (opts.title !== undefined) task.title = opts.title

  if (opts.deps !== undefined) {
    task.deps = csvList(opts.deps)
  } else {
    if (opts.addDeps) task.deps = dedup([...task.deps, ...csvList(opts.addDeps)])
    if (opts.removeDeps) {
      const toRemove = new Set(csvList(opts.removeDeps))
      task.deps = task.deps.filter((d) => !toRemove.has(d))
    }
  }

  // Enforce dependency integrity: if a doing task gains unmet deps, block it
  if (task.status === 'doing') {
    const unresolved = unresolvedDeps(file, task)
    if (unresolved.length > 0) {
      task.status = 'blocked'
      task.blocked = `waiting on ${unresolved.join(', ')}`
      task.log.push({
        date: today(),
        message: `blocked: waiting on ${unresolved.join(', ')}`,
        status: 'blocked',
      })
    }
  }

  if (opts.tags !== undefined) {
    task.tags = csvList(opts.tags)
  } else {
    if (opts.addTags) task.tags = dedup([...task.tags, ...csvList(opts.addTags)])
    if (opts.removeTags) {
      const toRemove = new Set(csvList(opts.removeTags))
      task.tags = task.tags.filter((t) => !toRemove.has(t))
    }
  }

  if (opts.priority !== undefined) task.priority = opts.priority
  if (opts.clearPriority) delete task.priority
  if (opts.due !== undefined) task.due = opts.due
  if (opts.clearDue) delete task.due
  if (opts.assignee !== undefined) task.assignee = opts.assignee
  if (opts.clearAssignee) delete task.assignee

  save(filePath, file)
  out(`Updated ${id}`)
}

export function registerEdit(program: Command): void {
  program
    .command('edit <id>')
    .description('Edit task metadata')
    .option('--title <title>', 'new title')
    .option('--deps <ids>', 'replace dependency list (comma-separated IDs)')
    .option('--tags <tags>', 'replace tag list (comma-separated)')
    .option('--add-deps <ids>', 'append dependencies (comma-separated IDs)')
    .option('--remove-deps <ids>', 'remove specific dependencies (comma-separated IDs)')
    .option('--add-tags <tags>', 'append tags (comma-separated)')
    .option('--remove-tags <tags>', 'remove specific tags (comma-separated)')
    .option('--priority <level>', 'set priority (high, medium, low)')
    .option('--clear-priority', 'remove priority')
    .option('--due <date>', 'set due date (YYYY-MM-DD)')
    .option('--clear-due', 'remove due date')
    .option('--assignee <name>', 'set assignee')
    .option('--clear-assignee', 'remove assignee')
    .action(withErrorHandler((filePath, id: string, opts: EditOptions) => {
      editTask(filePath, id, opts)
    }))
}
