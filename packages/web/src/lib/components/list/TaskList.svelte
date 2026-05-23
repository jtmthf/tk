<script lang="ts">
	import type { Task } from '@tk/core';
	import { appState } from '$lib/state/app.svelte';
	import TaskRow from './TaskRow.svelte';

	let { tasks }: { tasks: Task[] } = $props();

	let filteredTasks = $derived(
		tasks.filter((t) => {
			if (appState.searchQuery) {
				const q = appState.searchQuery.toLowerCase();
				const matches =
					t.title.toLowerCase().includes(q) ||
					t.log.some((l) => l.message.toLowerCase().includes(q));
				if (!matches) return false;
			}
			if (appState.statusFilter.length > 0 && !appState.statusFilter.includes(t.status)) return false;
			if (appState.tagFilter.length > 0 && !appState.tagFilter.some((tag) => t.tags.includes(tag))) return false;
			if (appState.priorityFilter.length > 0 && !appState.priorityFilter.includes(t.priority || '')) return false;
			if (appState.assigneeFilter && t.assignee !== appState.assigneeFilter) return false;
			return true;
		})
	);
</script>

<div class="task-list">
	{#if filteredTasks.length === 0}
		<div class="empty">
			<p>No tasks match your filters.</p>
		</div>
	{:else}
		<table class="table">
			<thead>
				<tr>
					<th class="col-status">Status</th>
					<th class="col-id">ID</th>
					<th class="col-title">Title</th>
					<th class="col-priority">Priority</th>
					<th class="col-tags">Tags</th>
					<th class="col-assignee">Assignee</th>
					<th class="col-due">Due</th>
				</tr>
			</thead>
			<tbody>
				{#each filteredTasks as task (task.id)}
					<TaskRow {task} />
				{/each}
			</tbody>
		</table>
	{/if}
</div>

<style>
	.task-list {
		width: 100%;
	}

	.empty {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-8);
		color: var(--color-text-muted);
		font-size: 0.875rem;
	}

	.table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.875rem;
	}

	th {
		text-align: left;
		padding: var(--space-2) var(--space-3);
		color: var(--color-text-muted);
		font-weight: 500;
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.025em;
		border-bottom: 1px solid var(--color-border);
		white-space: nowrap;
	}

	.col-status {
		width: 80px;
	}
	.col-id {
		width: 60px;
	}
	.col-priority {
		width: 80px;
	}
	.col-assignee {
		width: 100px;
	}
	.col-due {
		width: 100px;
	}
	.col-title {
		min-width: 200px;
	}
</style>
