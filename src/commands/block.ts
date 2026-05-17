import type { Command } from 'commander'
import { load, save, requireTask } from '../store.ts'
import { withErrorHandler } from '../ui.ts'

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

export function blockTask(filePath: string, id: string, reason: string, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = requireTask(file, id)

  task.status = 'blocked'
  task.blocked = reason
  task.log.push({ date: today(), message: `blocked: ${reason}`, status: 'blocked' })

  save(filePath, file)
  out(`Blocked ${id}: ${reason}`)
}

export function registerBlock(program: Command): void {
  program
    .command('block <id> <reason>')
    .description('Mark a task as blocked with a reason (→ [!])')
    .action(withErrorHandler((filePath, id: string, reason: string) => {
      blockTask(filePath, id, reason)
    }))
}
