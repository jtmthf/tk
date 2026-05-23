import type { Task, TaskStatus } from '@tk/core';

export interface AppState {
  tasks: Task[];
  selectedTaskId: string | null;
  view: 'list' | 'board';
  searchQuery: string;
  statusFilter: TaskStatus[];
  tagFilter: string[];
  priorityFilter: string[];
  assigneeFilter: string;
}
