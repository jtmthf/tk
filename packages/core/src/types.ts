export type TaskStatus = 'todo' | 'doing' | 'done' | 'blocked' | 'cancelled' | 'needs-review';

/** Maps the bracket character in `[x]` markers to a status. */
export const STATUS_FROM_MARKER: Record<string, TaskStatus> = {
  ' ': 'todo',
  '!': 'blocked',
  '-': 'cancelled',
  '>': 'doing',
  '?': 'needs-review',
  x: 'done',
};

/** Maps a status back to the single character used in `[x]` markers. */
export const MARKER_FROM_STATUS: Record<TaskStatus, string> = {
  blocked: '!',
  cancelled: '-',
  doing: '>',
  done: 'x',
  'needs-review': '?',
  todo: ' ',
};

export interface LogEntry {
  /** ISO date string: YYYY-MM-DD */
  date: string;
  message: string;
  /** The status resulting from this event — for event-sourced log entries. */
  status?: TaskStatus;
}

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  deps: string[];
  tags: string[];
  /** Priority level: high, medium, or low. */
  priority?: 'high' | 'medium' | 'low';
  /** Due date in ISO format: YYYY-MM-DD. */
  due?: string;
  /** Person assigned to this task. */
  assignee?: string;
  /** Reason for the block — only present when status is 'blocked'. */
  blocked?: string;
  /** Reason for cancellation — only present when status is 'cancelled'. */
  cancelReason?: string;
  log: LogEntry[];
  subtasks: Task[];
  /** ID of the parent task, if this is a subtask. */
  parent?: string;
}

export interface TaskFile {
  title: string;
  tasks: Task[];
}

export type OutputFormat = 'text' | 'json';
