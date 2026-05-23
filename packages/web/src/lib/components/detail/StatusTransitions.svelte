<script lang="ts">
	import type { Task } from '@tk/core';

	let { task }: { task: Task } = $props();

	async function transition(action: string, extra?: FormData) {
		const form = extra ?? new FormData();
		form.append('taskId', task.id);
		await fetch(`/?/${action}`, { method: 'POST', body: form });
		window.location.reload();
	}

	const transitions = $derived(() => {
		switch (task.status) {
			case 'todo':
				return [
					{ action: 'start', label: 'Start', color: 'var(--color-accent)' },
					{ action: 'cancel', label: 'Cancel', color: 'var(--color-text-muted)' }
				];
			case 'doing':
				return [
					{ action: 'done', label: 'Done', color: 'var(--color-success)' },
					{ action: 'block', label: 'Block', color: 'var(--color-danger)' },
					{ action: 'cancel', label: 'Cancel', color: 'var(--color-text-muted)' }
				];
			case 'blocked':
				return [
					{ action: 'unblock', label: 'Unblock', color: 'var(--color-accent)' },
					{ action: 'cancel', label: 'Cancel', color: 'var(--color-text-muted)' }
				];
			case 'needs-review':
				return [
					{ action: 'done', label: 'Approve', color: 'var(--color-success)' },
					{ action: 'cancel', label: 'Cancel', color: 'var(--color-text-muted)' }
				];
			case 'done':
				return [];
			case 'cancelled':
				return [];
			default:
				return [];
		}
	});
</script>

<div class="section">
	<h3 class="section-title">Status</h3>
	<div class="transitions">
		{#each transitions() as t (t.action)}
			{#if t.action === 'block'}
				<form
					method="POST"
					action="?/block"
					use:enhance
				>
					<input type="hidden" name="taskId" value={task.id} />
					<input
						type="text"
						name="reason"
						placeholder="Reason..."
						class="reason-input"
						required
					/>
					<button
						type="submit"
						class="btn"
						style:--btn-color={t.color}
					>
						{t.label}
					</button>
				</form>
			{:else}
				<form
					method="POST"
					action={`?/${t.action}`}
					use:enhance
				>
					<input type="hidden" name="taskId" value={task.id} />
					<button
						type="submit"
						class="btn"
						style:--btn-color={t.color}
					>
						{t.label}
					</button>
				</form>
			{/if}
		{/each}
	</div>
</div>

<script lang="ts" module>
	import { enhance } from '$app/forms';
</script>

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

	.transitions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	form {
		display: flex;
		gap: var(--space-2);
		align-items: center;
	}

	.btn {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--btn-color);
		background: color-mix(in srgb, var(--btn-color) 10%, transparent);
		border: 1px solid color-mix(in srgb, var(--btn-color) 30%, transparent);
	}

	.btn:hover {
		background: color-mix(in srgb, var(--btn-color) 20%, transparent);
	}

	.reason-input {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-bg);
		color: var(--color-text);
		font-size: 0.875rem;
		width: 140px;
	}

	.reason-input:focus {
		outline: none;
		border-color: var(--color-accent);
	}
</style>
