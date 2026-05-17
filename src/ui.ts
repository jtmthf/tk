import chalk from 'chalk'
import { TaskNotFoundError } from './errors.ts'

function levenshteinDistance(a: string, b: string): number {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i]![0] = i
  for (let j = 0; j <= n; j++) dp[0]![j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i]![j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1]![j - 1]!
          : Math.min(dp[i - 1]![j]!, dp[i]![j - 1]!, dp[i - 1]![j - 1]!) + 1
    }
  }
  return dp[m]![n]!
}

export function findSimilarIds(allIds: string[], query: string, maxDistance = 2): string[] {
  return allIds
    .map((id) => ({ id, dist: levenshteinDistance(id, query) }))
    .filter(({ dist }) => dist <= maxDistance && dist > 0)
    .sort((a, b) => a.dist - b.dist)
    .map(({ id }) => id)
}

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
