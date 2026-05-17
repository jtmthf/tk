import type { Command } from 'commander'
import { load, save, requireTask } from '../store.ts'
import { withErrorHandler } from '../ui.ts'

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

export function doneTask(filePath: string, id: string, opts: { message?: string }, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = requireTask(file, id)

  task.status = 'done'
  task.log.push({ date: today(), message: opts.message ?? 'done', status: 'done' })

  save(filePath, file)
  out(`Done ${id}`)
}

export function registerDone(program: Command): void {
  program
    .command('done <id>')
    .description('Mark a task as done ([>] → [x])')
    .option('-m, --message <msg>', 'custom log message')
    .action(withErrorHandler((filePath, id: string, opts: { message?: string }) => {
      doneTask(filePath, id, opts)
    }))
}
