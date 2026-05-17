import type { Command } from 'commander'
import { load, save, requireTask } from '../store.ts'
import { withErrorHandler } from '../ui.ts'

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

export function reviewTask(filePath: string, id: string, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = requireTask(file, id)

  task.status = 'needs-review'
  task.log.push({ date: today(), message: 'submitted for review', status: 'needs-review' })

  save(filePath, file)
  out(`Marked ${id} for review`)
}

export function registerReview(program: Command): void {
  program
    .command('review <id>')
    .description('Mark a task as needing review (→ [?])')
    .action(withErrorHandler((filePath, id: string) => {
      reviewTask(filePath, id)
    }))
}
