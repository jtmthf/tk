import type { Command } from 'commander'
import { load, save, findById } from '../store.js'

export interface EditOptions {
  title?: string
  deps?: string
  tags?: string
}

function csvList(s: string): string[] {
  return s.split(',').map((x) => x.trim()).filter(Boolean)
}

export function editTask(filePath: string, id: string, opts: EditOptions, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = findById(file, id)
  if (!task) throw new Error(`Task not found: ${id}`)

  if (opts.title !== undefined) task.title = opts.title
  if (opts.deps !== undefined) task.deps = csvList(opts.deps)
  if (opts.tags !== undefined) task.tags = csvList(opts.tags)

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
    .action((id: string, opts: EditOptions) => {
      try {
        editTask(process.env['_TK_FILE']!, id, opts)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
