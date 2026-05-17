import type { Command } from 'commander'
import { load, save, requireTask } from '../store.ts'
import { withErrorHandler } from '../ui.ts'

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

export function cancelTask(filePath: string, id: string, reason: string | undefined, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = requireTask(file, id)

  task.status = 'cancelled'
  if (reason) task.cancelReason = reason
  else delete task.cancelReason
  task.log.push({ date: today(), message: reason ? `cancelled: ${reason}` : 'cancelled', status: 'cancelled' })

  save(filePath, file)
  out(reason ? `Cancelled ${id}: ${reason}` : `Cancelled ${id}`)
}

export function registerCancel(program: Command): void {
  program
    .command('cancel <id> [reason]')
    .description('Cancel a task with an optional reason (→ [-])')
    .action(withErrorHandler((filePath, id: string, reason: string | undefined) => {
      cancelTask(filePath, id, reason)
    }))
}
