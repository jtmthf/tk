import type { Command } from 'commander'
import { load, save, findById, flatten } from '../store.js'
import type { Task } from '../types.js'

export interface AddOptions {
  parent?: string
  deps?: string
  tags?: string
}

function nextId(tasks: Task[]): string {
  const nums = flatten(tasks)
    .map((t) => /^T(\d+)$/.exec(t.id))
    .filter(Boolean)
    .map((m) => parseInt(m![1]!, 10))
  return `T${nums.length ? Math.max(...nums) + 1 : 1}`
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
    const parent = findById(file, opts.parent)
    if (!parent) throw new Error(`Task not found: ${opts.parent}`)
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
    .action((title: string, opts: AddOptions) => {
      try {
        addTask(process.env['_TK_FILE']!, title, opts)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
