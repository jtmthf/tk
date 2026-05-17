import type { Command } from 'commander'
import { load, save, findById } from '../store.js'

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

export function startTask(filePath: string, id: string, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = findById(file, id)
  if (!task) throw new Error(`Task not found: ${id}`)

  task.status = 'doing'
  task.log.push({ date: today(), message: 'started' })

  save(filePath, file)
  out(`Started ${id}`)
}

export function registerStart(program: Command): void {
  program
    .command('start <id>')
    .description('Mark a task as doing ([ ] → [>])')
    .action((id: string) => {
      try {
        startTask(process.env['_TK_FILE']!, id)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
