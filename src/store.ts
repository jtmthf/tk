import fs from 'node:fs'
import { parse, serialize } from './parser.js'
import type { Task, TaskFile } from './types.js'

/** Reads and parses the task file at the given path. */
export function load(filePath: string): TaskFile {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Task file not found: ${filePath}`)
  }
  return parse(fs.readFileSync(filePath, 'utf8'))
}

/** Serializes and writes the task file back to disk. */
export function save(filePath: string, file: TaskFile): void {
  fs.writeFileSync(filePath, serialize(file), 'utf8')
}

/** Returns a flat list of all tasks (including subtasks at any depth). */
export function flatten(tasks: Task[]): Task[] {
  return tasks.flatMap((t) => [t, ...flatten(t.subtasks)])
}

/** Finds a task by ID across the entire tree. Returns `undefined` if not found. */
export function findById(file: TaskFile, id: string): Task | undefined {
  return flatten(file.tasks).find((t) => t.id === id)
}

/** Returns IDs of tasks that have unmet dependencies (deps not yet `done`). */
export function unresolvedDeps(file: TaskFile, task: Task): string[] {
  const all = flatten(file.tasks)
  return task.deps.filter((depId) => {
    const dep = all.find((t) => t.id === depId)
    return dep === undefined || dep.status !== 'done'
  })
}
