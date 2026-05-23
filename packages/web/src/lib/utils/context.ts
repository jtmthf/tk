import type { Task } from '@tk/core';

export interface AppState {
  tasks: Task[];
  selectedTaskId: string | null;
  view: 'list' | 'board';
  searchQuery: string;
  statusFilter: string[];
  tagFilter: string[];
  priorityFilter: string[];
  assigneeFilter: string;
}
