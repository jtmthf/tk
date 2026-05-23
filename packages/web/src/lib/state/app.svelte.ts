import type { Task } from '@tk/core';

export const appState = $state({
	tasks: [] as Task[],
	selectedTaskId: null as string | null,
	view: 'list' as 'list' | 'board',
	searchQuery: '',
	statusFilter: [] as string[],
	tagFilter: [] as string[],
	priorityFilter: [] as string[],
	assigneeFilter: ''
});
