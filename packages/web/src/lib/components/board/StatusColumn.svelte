<script lang="ts">
	import type { Task } from '@tk/core';
	import { droppable } from '$lib/attachments/dragdrop';
	import KanbanCard from './KanbanCard.svelte';

	let { status, label, tasks }: { status: string; label: string; tasks: Task[] } = $props();

	function handleDrop(taskId: string) {
		const form = new FormData();
		form.append('taskId', taskId);

		let action = '';
		switch (status) {
			case 'doing':
				action = 'start';
				break;
			case 'done':
				action = 'done';
				break;
			case 'blocked':
				action = 'block';
				form.append('reason', 'Moved via board');
				break;
			case 'review':
				action = 'review';
				break;
			case 'cancelled':
				action = 'cancel';
				break;
			case 'todo':
				action = 'unblock';
				break;
		}

		if (action) {
			fetch(`/?/${action}`, { method: 'POST', body: form });
		}
	}
</script>

<div
	class="column"
	{@attach droppable({ status, onDrop: handleDrop })}
>
	<div class="column-header">
		<span class="status-dot" style:--status-color={`var(--color-status-${status})`}></span>
		<span class="label">{label}</span>
		<span class="count">{tasks.length}</span>
	</div>
	<div class="cards">
		{#if tasks.length === 0}
			<div class="empty">No tasks</div>
		{:else}
			{#each tasks as task (task.id)}
				<KanbanCard {task} />
			{/each}
		{/if}
	</div>
</div>

<style>
	.column {
		min-width: 280px;
		max-width: 280px;
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		background: var(--color-surface);
		border-radius: var(--radius-lg);
		padding: var(--space-3);
		border: 1px solid var(--color-border);
		transition: box-shadow 0.15s ease;
	}

	.column:global(.drop-target) {
		box-shadow: inset 0 0 0 2px var(--color-accent);
	}

	.column-header {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding-bottom: var(--space-2);
		border-bottom: 1px solid var(--color-border);
	}

	.status-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--status-color);
		flex-shrink: 0;
	}

	.label {
		font-weight: 600;
		font-size: 0.875rem;
	}

	.count {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		background: var(--color-bg);
		padding: 1px var(--space-2);
		border-radius: var(--radius);
		margin-left: auto;
	}

	.cards {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		overflow-y: auto;
		flex: 1;
		min-height: 0;
	}

	.empty {
		text-align: center;
		padding: var(--space-6) var(--space-3);
		color: var(--color-text-subtle);
		font-size: 0.875rem;
	}
</style>
