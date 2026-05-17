import type { Command } from 'commander'
import { load, save, requireTask } from '../store.ts'
import type { Task, TaskStatus } from '../types.ts'
import { withErrorHandler } from '../ui.ts'

function today(): string {
  return process.env['TK_TODAY'] ?? new Date().toISOString().split('T')[0]!
}

/** Replay the event log to find the status that was active before the most recent block. */
function inferPreviousStatus(task: Task): TaskStatus {
  // Find the most recent log entry with status === 'blocked'
  let blockedIdx = -1
  for (let i = task.log.length - 1; i >= 0; i--) {
    if (task.log[i]!.status === 'blocked') {
      blockedIdx = i
      break
    }
  }
  if (blockedIdx === -1) return 'todo'

  // Walk backward from the blocked entry to find the previous *non-blocked* status event
  for (let i = blockedIdx - 1; i >= 0; i--) {
    const status = task.log[i]!.status
    if (status !== undefined && status !== 'blocked') {
      return status
    }
  }

  return 'todo'
}

export function unblockTask(filePath: string, id: string, opts: { message?: string }, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = requireTask(file, id)

  const restoredStatus = inferPreviousStatus(task)
  task.status = restoredStatus
  delete task.blocked
  task.log.push({ date: today(), message: opts.message ?? 'unblocked', status: restoredStatus })

  save(filePath, file)
  out(`Unblocked ${id} (blocked → ${restoredStatus})`)
}

export function registerUnblock(program: Command): void {
  program
    .command('unblock <id>')
    .description('Clear a block — transitions to [>] if was previously doing, otherwise [ ]')
    .option('-m, --message <msg>', 'custom log message')
    .action(withErrorHandler((filePath, id: string, opts: { message?: string }) => {
      unblockTask(filePath, id, opts)
    }))
}
