import type { Command } from 'commander'
import { load, save, findById } from '../store.js'

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

export function doneTask(filePath: string, id: string, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = findById(file, id)
  if (!task) throw new Error(`Task not found: ${id}`)

  task.status = 'done'
  task.log.push({ date: today(), message: 'done' })

  save(filePath, file)
  out(`Done ${id}`)
}

export function registerDone(program: Command): void {
  program
    .command('done <id>')
    .description('Mark a task as done ([>] → [x])')
    .action((id: string) => {
      try {
        doneTask(process.env['_TK_FILE']!, id)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
