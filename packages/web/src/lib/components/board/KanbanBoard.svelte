<script lang="ts">
	import type { Task } from '@tk/core';
	import StatusColumn from './StatusColumn.svelte';

	let { tasks }: { tasks: Task[] } = $props();

	const COLUMNS: { status: string; label: string }[] = [
		{ status: 'todo', label: 'Todo' },
		{ status: 'doing', label: 'Doing' },
		{ status: 'blocked', label: 'Blocked' },
		{ status: 'review', label: 'Review' },
		{ status: 'done', label: 'Done' },
		{ status: 'cancelled', label: 'Cancelled' }
	];

	let columns = $derived(
		COLUMNS.map((col) => ({
			...col,
			tasks: tasks.filter((t) => t.status === col.status)
		}))
	);
</script>

<div class="kanban-board">
	{#each columns as column (column.status)}
		<StatusColumn status={column.status} label={column.label} tasks={column.tasks} />
	{/each}
</div>

<style>
	.kanban-board {
		display: flex;
		gap: var(--space-4);
		overflow-x: auto;
		padding-bottom: var(--space-2);
		min-height: 0;
	}
</style>
