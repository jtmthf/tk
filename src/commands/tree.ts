import type { Command } from 'commander'
import { load, findById } from '../store.js'
import type { Task } from '../types.js'
import { MARKER_FROM_STATUS } from '../types.js'

function renderTree(tasks: Task[], out: (s: string) => void, depth = 0): void {
  const pad = '  '.repeat(depth)
  for (const t of tasks) {
    out(`${pad}[${MARKER_FROM_STATUS[t.status]}] ${t.id} — ${t.title}`)
    if (t.subtasks.length > 0) renderTree(t.subtasks, out, depth + 1)
  }
}

export function treeTask(filePath: string, id: string | undefined, out: (s: string) => void = console.log): void {
  const file = load(filePath)

  if (id !== undefined) {
    const task = findById(file, id)
    if (!task) throw new Error(`Task not found: ${id}`)
    renderTree([task], out)
    return
  }

  renderTree(file.tasks, out)
}

export function registerTree(program: Command): void {
  program
    .command('tree [id]')
    .description('Render the full task tree, or the subtree rooted at <id>')
    .action((id: string | undefined) => {
      try {
        treeTask(process.env['_TK_FILE']!, id)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
