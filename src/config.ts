import path from 'node:path'

export const DEFAULT_FILENAME = 'tasks.tk'

/**
 * Resolves the path to the task file. Priority:
 * 1. `--file` CLI option (passed explicitly)
 * 2. `TK_FILE` environment variable
 * 3. `tasks.tk` in the current working directory
 */
export function resolveFilePath(override?: string): string {
  return override ?? process.env['TK_FILE'] ?? path.join(process.cwd(), DEFAULT_FILENAME)
}
