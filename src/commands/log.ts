import type { Command } from 'commander'
import { load, save, requireTask } from '../store.ts'
import type { TaskStatus } from '../types.ts'
import { withErrorHandler } from '../ui.ts'

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

export function logTask(filePath: string, id: string, message: string, opts: { date?: string; status?: TaskStatus }, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = requireTask(file, id)

  const date = opts.date ?? today()
  task.log.push({ date, message, ...(opts.status && { status: opts.status }) })

  save(filePath, file)
  out(`Logged on ${id}: ${message}`)
}

export function registerLog(program: Command): void {
  program
    .command('log <id> <message>')
    .description('Append a dated log entry to a task')
    .option('--date <date>', 'log date in YYYY-MM-DD format (defaults to today)')
    .option('--status <status>', 'record this entry as a status transition (todo, doing, done, blocked, cancelled, needs-review)')
    .action(withErrorHandler((filePath, id: string, message: string, opts: { date?: string; status?: TaskStatus }) => {
      logTask(filePath, id, message, opts)
    }))
}
