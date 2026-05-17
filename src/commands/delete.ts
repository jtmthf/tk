import type { Command } from 'commander'
import { load, save, requireTask, findDependents, removeTask, removeDepsFromAllTasks } from '../store.ts'
import { withErrorHandler } from '../ui.ts'

export interface DeleteOptions {
  keepSubtasks?: boolean
  force?: boolean
}

function promoteSubtasks(file: import('../types.ts').TaskFile, task: import('../types.ts').Task, parentId?: string): void {
  const subtasks = task.subtasks
  if (subtasks.length === 0) return

  // Clear parent on promoted subtasks
  for (const sub of subtasks) {
    delete sub.parent
  }

  if (parentId) {
    // Task was a subtask — insert into parent's subtasks
    const parent = requireTask(file, parentId)
    const idx = parent.subtasks.findIndex((t) => t.id === task.id)
    if (idx !== -1) {
      parent.subtasks.splice(idx, 1, ...subtasks)
    }
  } else {
    // Task was top-level — insert into file.tasks
    const idx = file.tasks.findIndex((t) => t.id === task.id)
    if (idx !== -1) {
      file.tasks.splice(idx, 1, ...subtasks)
    }
  }
}

export function deleteTask(filePath: string, id: string, opts: DeleteOptions, out: (s: string) => void = console.log): void {
  const file = load(filePath)
  const task = requireTask(file, id)

  // Check for dependents unless --force
  if (!opts.force) {
    const dependents = findDependents(file, id)
    if (dependents.length > 0) {
      const depIds = dependents.map((t) => t.id).join(', ')
      throw new Error(`Cannot delete ${id}: depended on by ${depIds}. Use --force to override.`)
    }
  }

  const subCount = task.subtasks.length

  if (opts.keepSubtasks) {
    promoteSubtasks(file, task, task.parent)
    // promoteSubtasks already removed the task from the tree
  } else {
    const removed = removeTask(file, id)
    if (!removed) {
      throw new Error(`Failed to delete ${id}`)
    }
  }

  removeDepsFromAllTasks(file, id)
  save(filePath, file)

  const subMsg = opts.keepSubtasks && subCount > 0
    ? ` (kept ${subCount} subtask${subCount === 1 ? '' : 's'})`
    : ''
  out(`Deleted ${id}${subMsg}`)
}

export function registerDelete(program: Command): void {
  program
    .command('delete <id>')
    .description('Delete a task and its subtasks')
    .option('--keep-subtasks', 'promote subtasks instead of deleting them')
    .option('--force', 'delete even if other tasks depend on this one')
    .action(withErrorHandler((filePath, id: string, opts: DeleteOptions) => {
      deleteTask(filePath, id, opts)
    }))
}
