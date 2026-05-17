import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { findSimilarIds, formatError } from './ui.ts'
import { TaskNotFoundError } from './errors.ts'

describe('findSimilarIds', () => {
  it('returns empty array when no ids within distance 2', () => {
    assert.deepEqual(findSimilarIds(['T12345'], 'T99'), [])
  })

  it('returns ids within edit distance 2, sorted closest first', () => {
    assert.deepEqual(findSimilarIds(['T1', 'T11', 'T111', 'T99'], 'T1'), ['T11', 'T111', 'T99'])
  })

  it('returns matches sorted by distance', () => {
    assert.deepEqual(findSimilarIds(['T1', 'T2', 'T12', 'T999'], 'T1'), ['T2', 'T12'])
  })

  it('returns closest matches for near-exact query', () => {
    assert.deepEqual(findSimilarIds(['T11', 'T12', 'T21'], 'T11'), ['T12', 'T21'])
  })

  it('returns multiple matches sorted by distance', () => {
    assert.deepEqual(findSimilarIds(['T1', 'T11', 'T111'], 'T11'), ['T1', 'T111'])
  })
})

describe('formatError', () => {
  it('includes file path in the output', () => {
    const err = new TaskNotFoundError('T99', ['T1', 'T2'])
    const result = formatError(err, '/path/to/tasks.tk')
    assert.ok(result.includes('/path/to/tasks.tk'))
  })

  it('shows "did you mean" for TaskNotFoundError with similar ids', () => {
    const err = new TaskNotFoundError('T1', ['T1', 'T2', 'T11'])
    const result = formatError(err, 'tasks.tk')
    assert.ok(result.toLowerCase().includes('did you mean'))
    assert.ok(result.includes('T11'))
  })

  it('does not show "did you mean" when no similar ids', () => {
    const err = new TaskNotFoundError('T999', ['T1', 'T11', 'T12'])
    const result = formatError(err, 'tasks.tk')
    assert.ok(!result.toLowerCase().includes('did you mean'))
  })

  it('formats generic errors with file path', () => {
    const err = new Error('disk full')
    const result = formatError(err, 'tasks.tk')
    assert.ok(result.includes('disk full'))
    assert.ok(result.includes('tasks.tk'))
  })
})
