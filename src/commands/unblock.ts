import type { Command } from 'commander'
import { load, save, findById } from '../store.js'

export function unblockTask(filePath: string, id: string, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = findById(file, id)
  if (!task) throw new Error(`Task not found: ${id}`)

  task.status = 'todo'
  delete task.blocked

  save(filePath, file)
  out(`Unblocked ${id}`)
}

export function registerUnblock(program: Command): void {
  program
    .command('unblock <id>')
    .description('Clear a block — transitions to [>] if was previously doing, otherwise [ ]')
    .action((id: string) => {
      try {
        unblockTask(process.env['_TK_FILE']!, id)
      } catch (e) {
        console.error((e as Error).message)
        process.exit(1)
      }
    })
}
