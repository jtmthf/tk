<script lang="ts">
	import type { Task } from '@tk/core';
	import { appState } from '$lib/state/app.svelte';

	let { task }: { task: Task } = $props();

	let isSelected = $derived(appState.selectedTaskId === task.id);

	function select() {
		appState.selectedTaskId = task.id;
	}

	function statusLabel(status: string) {
		return {
			todo: 'Todo',
			doing: 'Doing',
			done: 'Done',
			blocked: 'Blocked',
			'review': 'Review',
			cancelled: 'Cancelled'
		}[status] ?? status;
	}

	function priorityColor(priority?: string) {
		return {
			high: 'var(--color-danger)',
			medium: 'var(--color-warning)',
			low: 'var(--color-text-subtle)'
		}[priority || ''] ?? 'var(--color-text-subtle)';
	}

	function isOverdue(due?: string) {
		if (!due) return false;
		return new Date(due) < new Date();
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<tr
	class={['task-row', isSelected && 'selected']}
	onclick={select}
>
	<td>
		<span
			class="status-badge"
			style:--status-color={`var(--color-status-${task.status})`}
		>
			{statusLabel(task.status)}
		</span>
	</td>
	<td class="id">{task.id}</td>
	<td class="title">{task.title}</td>
	<td>
		{#if task.priority}
			<span
				class="priority-badge"
				style:color={priorityColor(task.priority)}
			>
				{task.priority}
			</span>
		{/if}
	</td>
	<td>
		<div class="tags">
			{#each task.tags as tag (tag)}
				<span class="tag">{tag}</span>
			{/each}
		</div>
	</td>
	<td class="muted">{task.assignee || ''}</td>
	<td class={['muted', isOverdue(task.due) && 'overdue']}>
		{task.due || ''}
	</td>
</tr>

<style>
	.task-row {
		cursor: pointer;
		border-bottom: 1px solid var(--color-border);
	}

	.task-row:hover {
		background: var(--color-surface-hover);
	}

	.task-row.selected {
		background: var(--color-surface-hover);
	}

	td {
		padding: var(--space-2) var(--space-3);
		vertical-align: middle;
	}

	.status-badge {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		padding: 2px var(--space-2);
		border-radius: var(--radius);
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--status-color);
		background: color-mix(in srgb, var(--status-color) 10%, transparent);
	}

	.id {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.title {
		font-weight: 500;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 400px;
	}

	.priority-badge {
		font-size: 0.75rem;
		font-weight: 500;
		text-transform: capitalize;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
	}

	.tag {
		font-size: 0.75rem;
		padding: 1px var(--space-2);
		border-radius: var(--radius);
		background: var(--color-surface-hover);
		color: var(--color-text-muted);
	}

	.muted {
		color: var(--color-text-muted);
		font-size: 0.875rem;
	}

	.overdue {
		color: var(--color-danger);
		font-weight: 500;
	}
</style>
