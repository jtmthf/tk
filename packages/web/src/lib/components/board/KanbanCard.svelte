<script lang="ts">
	import type { Task } from '@tk/core';
	import { appState } from '$lib/state/app.svelte';
	import { draggable } from '$lib/attachments/dragdrop';

	let { task }: { task: Task } = $props();

	let isSelected = $derived(appState.selectedTaskId === task.id);

	function select() {
		appState.selectedTaskId = task.id;
	}

	async function moveTo(status: string) {
		const form = new FormData();
		form.append('taskId', task.id);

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
			await fetch(`/?/${action}`, { method: 'POST', body: form });
			window.location.reload();
		}
	}

	let showMenu = $state(false);
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class={['card', isSelected && 'selected']}
	{@attach draggable({ taskId: task.id, sourceStatus: task.status })}
	onclick={select}
>
	<div class="card-header">
		<span class="id">{task.id}</span>
		<div class="card-actions">
			<button
				class="menu-btn"
				onclick={(e) => {
					e.stopPropagation();
					showMenu = !showMenu;
				}}
			>
				...
			</button>
			{#if showMenu}
				<div class="menu">
					{#each ['todo', 'doing', 'blocked', 'review', 'done', 'cancelled'] as s (s)}
						{#if s !== task.status}
							<button
								class="menu-item"
								onclick={(e) => {
									e.stopPropagation();
									moveTo(s);
								}}
							>
								Move to {s}
							</button>
						{/if}
					{/each}
				</div>
			{/if}
		</div>
	</div>
	<div class="title">{task.title}</div>
	{#if task.tags.length > 0}
		<div class="tags">
			{#each task.tags as tag (tag)}
				<span class="tag">{tag}</span>
			{/each}
		</div>
	{/if}
	<div class="card-footer">
		{#if task.priority}
			<span
				class="priority"
				style:color={
					task.priority === 'high'
						? 'var(--color-danger)'
						: task.priority === 'medium'
							? 'var(--color-warning)'
							: 'var(--color-text-subtle)'
				}
			>
				{task.priority}
			</span>
		{/if}
		{#if task.assignee}
			<span class="assignee">{task.assignee}</span>
		{/if}
	</div>
</div>

<style>
	.card {
		background: var(--color-bg);
		border-radius: var(--radius);
		padding: var(--space-3);
		border: 1px solid var(--color-border);
		border-left: 3px solid var(--color-status-todo);
		cursor: pointer;
		position: relative;
		transition: box-shadow 0.15s ease, transform 0.15s ease;
	}

	.card:hover {
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
	}

	.card:global(.dragging) {
		opacity: 0.4;
		transform: scale(0.95);
	}

	.card.selected {
		box-shadow: 0 0 0 2px var(--color-accent);
	}

	.card-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: var(--space-2);
	}

	.id {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.title {
		font-weight: 500;
		font-size: 0.875rem;
		margin-bottom: var(--space-2);
		line-height: 1.4;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
		margin-bottom: var(--space-2);
	}

	.tag {
		font-size: 0.75rem;
		padding: 1px var(--space-2);
		border-radius: var(--radius);
		background: var(--color-surface-hover);
		color: var(--color-text-muted);
	}

	.card-footer {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.priority {
		font-size: 0.75rem;
		font-weight: 500;
		text-transform: capitalize;
	}

	.assignee {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		margin-left: auto;
	}

	.card-actions {
		position: relative;
	}

	.menu-btn {
		font-size: 1rem;
		color: var(--color-text-muted);
		padding: 0 var(--space-1);
		line-height: 1;
	}

	.menu-btn:hover {
		color: var(--color-text);
	}

	.menu {
		position: absolute;
		right: 0;
		top: 100%;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
		z-index: 10;
		min-width: 140px;
		overflow: hidden;
	}

	.menu-item {
		display: block;
		width: 100%;
		padding: var(--space-2) var(--space-3);
		font-size: 0.875rem;
		text-align: left;
		color: var(--color-text);
	}

	.menu-item:hover {
		background: var(--color-surface-hover);
	}
</style>
