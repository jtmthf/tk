import type { Command } from 'commander'
import { load, save, requireTask } from '../store.ts'
import { withErrorHandler } from '../ui.ts'

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

export function startTask(filePath: string, id: string, opts: { message?: string }, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = requireTask(file, id)

  task.status = 'doing'
  task.log.push({ date: today(), message: opts.message ?? 'started', status: 'doing' })

  save(filePath, file)
  out(`Started ${id}`)
}

export function registerStart(program: Command): void {
  program
    .command('start <id>')
    .description('Mark a task as doing ([ ] → [>])')
    .option('-m, --message <msg>', 'custom log message')
    .action(withErrorHandler((filePath, id: string, opts: { message?: string }) => {
      startTask(filePath, id, opts)
    }))
}
