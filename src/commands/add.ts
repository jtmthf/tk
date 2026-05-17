import type { Command } from 'commander'
import { load, save, requireTask, flatten } from '../store.ts'
import type { Task } from '../types.ts'
import { withErrorHandler } from '../ui.ts'

export interface AddOptions {
  parent?: string
  deps?: string
  tags?: string
}

function nextId(tasks: Task[]): string {
  let max = 0
  for (const t of flatten(tasks)) {
    const n = parseInt(t.id.slice(1), 10)
    if (!isNaN(n) && n > max) max = n
  }
  return `T${max + 1}`
}

function csvList(s: string): string[] {
  return s.split(',').map((x) => x.trim()).filter(Boolean)
}

export function addTask(filePath: string, title: string, opts: AddOptions, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const id = nextId(file.tasks)

  const task: Task = {
    id,
    title,
    status: 'todo',
    deps: opts.deps ? csvList(opts.deps) : [],
    tags: opts.tags ? csvList(opts.tags) : [],
    log: [],
    subtasks: [],
  }

  if (opts.parent) {
    const parent = requireTask(file, opts.parent)
    task.parent = opts.parent
    parent.subtasks.push(task)
  } else {
    file.tasks.push(task)
  }

  save(filePath, file)
  out(`Added ${id} — ${title}`)
}

export function registerAdd(program: Command): void {
  program
    .command('add <title>')
    .description('Add a new task')
    .option('--parent <id>', 'make this a subtask of <id>')
    .option('--deps <ids>', 'comma-separated list of dependency IDs')
    .option('--tags <tags>', 'comma-separated list of tags')
    .action(withErrorHandler((filePath, title: string, opts: AddOptions) => {
      addTask(filePath, title, opts)
    }))
}
