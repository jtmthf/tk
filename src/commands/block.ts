import type { Command } from 'commander'
import { load, save, findById } from '../store.js'

export function blockTask(filePath: string, id: string, reason: string, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = findById(file, id)
  if (!task) throw new Error(`Task not found: ${id}`)

  task.status = 'blocked'
  task.blocked = reason

  save(filePath, file)
  out(`Blocked ${id}: ${reason}`)
}

export function registerBlock(program: Command): void {
  program
    .command('block <id> <reason>')
    .description('Mark a task as blocked with a reason (→ [!])')
    .action((id: string, reason: string) => {
      try {
        blockTask(process.env['_TK_FILE']!, id, reason)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
