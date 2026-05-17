import type { Command } from 'commander'
import { load, requireTask } from '../store.ts'
import type { Task } from '../types.ts'
import { MARKER_FROM_STATUS } from '../types.ts'
import { withErrorHandler } from '../ui.ts'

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
    const task = requireTask(file, id)
    renderTree([task], out)
    return
  }

  renderTree(file.tasks, out)
}

export function registerTree(program: Command): void {
  program
    .command('tree [id]')
    .description('Render the full task tree, or the subtree rooted at <id>')
    .action(withErrorHandler((filePath, id: string | undefined) => {
      treeTask(filePath, id)
    }))
}
