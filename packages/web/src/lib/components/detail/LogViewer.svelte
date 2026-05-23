<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Task } from '@tk/core';

	let { task }: { task: Task } = $props();

	let newMessage = $state('');

	function statusFromLog(status?: string) {
		return status ? `[${status}]` : '';
	}
</script>

<div class="section">
	<h3 class="section-title">Activity Log</h3>
	<ul class="log-list">
		{#each task.log as entry, i (i)}
			<li class="log-entry">
				<span class="log-date">{entry.date}</span>
				<span class="log-message">{entry.message} {statusFromLog(entry.status)}</span>
			</li>
		{/each}
	</ul>
	<form
		method="POST"
		action="?/log"
		use:enhance
		onsubmit={() => {
			newMessage = '';
		}}
	>
		<input type="hidden" name="taskId" value={task.id} />
		<div class="log-input-row">
			<input
				type="text"
				name="message"
				placeholder="Add a note..."
				bind:value={newMessage}
				class="log-input"
				required
			/>
			<button type="submit" class="log-btn">Add</button>
		</div>
	</form>
</div>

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

	.log-list {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		max-height: 300px;
		overflow-y: auto;
	}

	.log-entry {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding: var(--space-2);
		background: var(--color-surface);
		border-radius: var(--radius);
	}

	.log-date {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		font-family: var(--font-mono);
	}

	.log-message {
		font-size: 0.875rem;
		color: var(--color-text);
	}

	.log-input-row {
		display: flex;
		gap: var(--space-2);
	}

	.log-input {
		flex: 1;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-bg);
		color: var(--color-text);
		font-size: 0.875rem;
	}

	.log-input:focus {
		outline: none;
		border-color: var(--color-accent);
	}

	.log-btn {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		background: var(--color-accent);
		color: white;
		font-size: 0.875rem;
		font-weight: 500;
		flex-shrink: 0;
	}

	.log-btn:hover {
		background: var(--color-accent-hover);
	}
</style>
