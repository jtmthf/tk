export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array.from({ length: n + 1 }, () => 0),
  );
  for (let i = 0; i <= m; i++) {
    dp[i]![0] = i;
  }
  for (let j = 0; j <= n; j++) {
    dp[0]![j] = j;
  }
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i]![j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1]![j - 1]!
          : Math.min(dp[i - 1]![j]!, dp[i]![j - 1]!, dp[i - 1]![j - 1]!) + 1;
    }
  }
  return dp[m]![n]!;
}

export function findSimilarIds(allIds: string[], query: string, maxDistance = 2): string[] {
  return allIds
    .map((id) => ({ dist: levenshteinDistance(id, query), id }))
    .filter(({ dist }) => dist <= maxDistance && dist > 0)
    .toSorted((a, b) => a.dist - b.dist)
    .map(({ id }) => id);
}
