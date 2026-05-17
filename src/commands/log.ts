import type { Command } from 'commander'
import { load, save, findById } from '../store.js'

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

export function logTask(filePath: string, id: string, message: string, opts: { date?: string }, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = findById(file, id)
  if (!task) throw new Error(`Task not found: ${id}`)

  const date = opts.date ?? today()
  task.log.push({ date, message })

  save(filePath, file)
  out(`Logged on ${id}: ${message}`)
}

export function registerLog(program: Command): void {
  program
    .command('log <id> <message>')
    .description('Append a dated log entry to a task')
    .option('--date <date>', 'log date in YYYY-MM-DD format (defaults to today)')
    .action((id: string, message: string, opts: { date?: string }) => {
      try {
        logTask(process.env['_TK_FILE']!, id, message, opts)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
