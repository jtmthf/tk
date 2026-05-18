import chalk from 'chalk'
import { TaskNotFoundError, findSimilarIds } from '@tk/core'

export function formatError(err: unknown, filePath: string): string {
  const label = chalk.red('error')

  if (err instanceof TaskNotFoundError) {
    const msg = `${label}: ${err.message}`
    const context = chalk.dim(`  in ${filePath}`)
    const similar = findSimilarIds(err.availableIds, err.id)
    if (similar.length === 0) return `${msg}\n${context}`
    return `${msg}\n${context}\n  did you mean: ${similar.join(', ')}?`
  }

  const message = err instanceof Error ? err.message : String(err)
  return `${label}: ${message}\n${chalk.dim(`  in ${filePath}`)}`
}

export function handleError(err: unknown, filePath: string): never {
  console.error(formatError(err, filePath))
  process.exit(1)
}

export function withErrorHandler(fn: (filePath: string, ...args: any[]) => void): (...args: any[]) => void {
  return (...args: any[]) => {
    try {
      fn(process.env['_TK_FILE']!, ...args)
    } catch (e) {
      handleError(e, process.env['_TK_FILE']!)
    }
  }
}
