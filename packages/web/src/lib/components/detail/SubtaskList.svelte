<script lang="ts">
	import type { Task } from '@tk/core';

	let { task }: { task: Task } = $props();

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
</script>

{#if task.subtasks.length > 0}
	<div class="section">
		<h3 class="section-title">Subtasks ({task.subtasks.length})</h3>
		<ul class="subtask-list">
			{#each task.subtasks as sub (sub.id)}
				<li class="subtask">
					<span
						class="status-dot"
						style:--status-color={`var(--color-status-${sub.status})`}
					></span>
					<span class="subtask-id">{sub.id}</span>
					<span class="subtask-title">{sub.title}</span>
					<span class="subtask-status">{statusLabel(sub.status)}</span>
				</li>
			{/each}
		</ul>
	</div>
{/if}

<style>
	.section {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.section-title {
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.025em;
		color: var(--color-text-muted);
	}

	.subtask-list {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.subtask {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2);
		background: var(--color-surface);
		border-radius: var(--radius);
	}

	.status-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--status-color);
		flex-shrink: 0;
	}

	.subtask-id {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--color-text-muted);
		flex-shrink: 0;
	}

	.subtask-title {
		font-size: 0.875rem;
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.subtask-status {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		flex-shrink: 0;
	}
</style>
