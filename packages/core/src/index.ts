// Types
export type { Task, TaskFile, TaskStatus, LogEntry, OutputFormat } from './types.ts';
export { STATUS_FROM_MARKER, MARKER_FROM_STATUS } from './types.ts';

// Errors
export { TaskNotFoundError, ParseError } from './errors.ts';

// Parser
export { parse, serialize } from './parser.ts';

// Store
export {
  load,
  save,
  flatten,
  findById,
  requireTask,
  findDependents,
  removeTask,
  removeDepsFromAllTasks,
  unresolvedDeps,
} from './store.ts';

// Graph
export type { Graph, Wave, PlanResult } from './graph.ts';
export { buildGraph, transitiveDeps, computePlan, toDOT, toMermaid } from './graph.ts';

// Fuzzy matching
export { findSimilarIds, levenshteinDistance } from './fuzzy.ts';

// Utilities
export { today, csvList, dedup, nextId, inferPreviousStatus } from './utils.ts';

// Operations
export type {
  CreateTaskOptions,
  StatusTransitionOptions,
  EditTaskChanges,
  DeleteTaskOptions,
  FilterOptions,
} from './operations.ts';
export {
  createTask,
  startTask,
  completeTask,
  blockTask,
  unblockTask,
  cancelTask,
  markForReview,
  editTask,
  deleteTask,
  addLogEntry,
  filterTasks,
  sortTasks,
  searchTasks,
  getNextActionable,
} from './operations.ts';

// Bulk
export type { BulkUpdateOptions } from './bulk.ts';
export { bulkUpdateTasks } from './bulk.ts';

// Export
export { exportToCSV, exportToJSON } from './export.ts';

// Import
export { importFromCSV, importFromJSON, mergeTasks } from './import.ts';
export type { MergeResult } from './import.ts';
