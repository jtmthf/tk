import type { Command } from 'commander'
import { load, save, findById } from '../store.js'

export function cancelTask(filePath: string, id: string, reason: string | undefined, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = findById(file, id)
  if (!task) throw new Error(`Task not found: ${id}`)

  task.status = 'cancelled'
  if (reason) task.cancelReason = reason

  save(filePath, file)
  out(reason ? `Cancelled ${id}: ${reason}` : `Cancelled ${id}`)
}

export function registerCancel(program: Command): void {
  program
    .command('cancel <id> [reason]')
    .description('Cancel a task with an optional reason (→ [-])')
    .action((id: string, reason: string | undefined) => {
      try {
        cancelTask(process.env['_TK_FILE']!, id, reason)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
