import type { Command } from 'commander'
import { load, save, findById } from '../store.js'

export function reviewTask(filePath: string, id: string, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = findById(file, id)
  if (!task) throw new Error(`Task not found: ${id}`)

  task.status = 'needs-review'

  save(filePath, file)
  out(`Marked ${id} for review`)
}

export function registerReview(program: Command): void {
  program
    .command('review <id>')
    .description('Mark a task as needing review (→ [?])')
    .action((id: string) => {
      try {
        reviewTask(process.env['_TK_FILE']!, id)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
