<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Task } from '@tk/core';

	let { task }: { task: Task } = $props();

	let editing = $state(false);
	let editTitle = $state(task.title);
	let editDeps = $state(task.deps.join(', '));
	let editTags = $state(task.tags.join(', '));
	let editPriority = $state(task.priority || '');
	let editDue = $state(task.due || '');
	let editAssignee = $state(task.assignee || '');

	function startEdit() {
		editing = true;
		editTitle = task.title;
		editDeps = task.deps.join(', ');
		editTags = task.tags.join(', ');
		editPriority = task.priority || '';
		editDue = task.due || '';
		editAssignee = task.assignee || '';
	}
</script>

<div class="section">
	<h3 class="section-title">Properties</h3>
	{#if editing}
		<form
			method="POST"
			action="?/edit"
			use:enhance
			onsubmit={() => (editing = false)}
		>
			<input type="hidden" name="taskId" value={task.id} />
			<div class="field">
				<label for="edit-title">Title</label>
				<input id="edit-title" type="text" name="title" bind:value={editTitle} />
			</div>
			<div class="field">
				<label for="edit-deps">Dependencies (comma-separated)</label>
				<input id="edit-deps" type="text" name="deps" bind:value={editDeps} />
			</div>
			<div class="field">
				<label for="edit-tags">Tags (comma-separated)</label>
				<input id="edit-tags" type="text" name="tags" bind:value={editTags} />
			</div>
			<div class="field">
				<label for="edit-priority">Priority</label>
				<select id="edit-priority" name="priority" bind:value={editPriority}>
					<option value="">None</option>
					<option value="high">High</option>
					<option value="medium">Medium</option>
					<option value="low">Low</option>
				</select>
			</div>
			<div class="field">
				<label for="edit-due">Due date</label>
				<input id="edit-due" type="date" name="due" bind:value={editDue} />
			</div>
			<div class="field">
				<label for="edit-assignee">Assignee</label>
				<input id="edit-assignee" type="text" name="assignee" bind:value={editAssignee} />
			</div>
			<div class="actions">
				<button type="submit" class="btn-primary">Save</button>
				<button type="button" class="btn-secondary" onclick={() => (editing = false)}>Cancel</button>
			</div>
		</form>
	{:else}
		<div class="properties">
			<div class="prop">
				<span class="prop-label">Title</span>
				<span class="prop-value">{task.title}</span>
			</div>
			{#if task.deps.length > 0}
				<div class="prop">
					<span class="prop-label">Dependencies</span>
					<span class="prop-value">{task.deps.join(', ')}</span>
				</div>
			{/if}
			{#if task.tags.length > 0}
				<div class="prop">
					<span class="prop-label">Tags</span>
					<div class="prop-tags">
						{#each task.tags as tag (tag)}
							<span class="prop-tag">{tag}</span>
						{/each}
					</div>
				</div>
			{/if}
			{#if task.priority}
				<div class="prop">
					<span class="prop-label">Priority</span>
					<span
						class="prop-value"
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
				</div>
			{/if}
			{#if task.due}
				<div class="prop">
					<span class="prop-label">Due</span>
					<span class="prop-value">{task.due}</span>
				</div>
			{/if}
			{#if task.assignee}
				<div class="prop">
					<span class="prop-label">Assignee</span>
					<span class="prop-value">{task.assignee}</span>
				</div>
			{/if}
			<button class="edit-btn" onclick={startEdit}>Edit</button>
		</div>
	{/if}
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

	.properties {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.prop {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.prop-label {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		font-weight: 500;
	}

	.prop-value {
		font-size: 0.875rem;
		color: var(--color-text);
		font-weight: 500;
	}

	.prop-tags {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
	}

	.prop-tag {
		font-size: 0.75rem;
		padding: 1px var(--space-2);
		border-radius: var(--radius);
		background: var(--color-surface-hover);
		color: var(--color-text-muted);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.field label {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		font-weight: 500;
	}

	.field input,
	.field select {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-bg);
		color: var(--color-text);
		font-size: 0.875rem;
	}

	.field input:focus,
	.field select:focus {
		outline: none;
		border-color: var(--color-accent);
	}

	.actions {
		display: flex;
		gap: var(--space-2);
		margin-top: var(--space-2);
	}

	.btn-primary {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		background: var(--color-accent);
		color: white;
		font-size: 0.875rem;
		font-weight: 500;
	}

	.btn-primary:hover {
		background: var(--color-accent-hover);
	}

	.btn-secondary {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		background: var(--color-surface);
		color: var(--color-text);
		font-size: 0.875rem;
		border: 1px solid var(--color-border);
	}

	.btn-secondary:hover {
		background: var(--color-surface-hover);
	}

	.edit-btn {
		margin-top: var(--space-2);
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		background: var(--color-surface);
		color: var(--color-text-muted);
		font-size: 0.875rem;
		border: 1px solid var(--color-border);
		align-self: flex-start;
	}

	.edit-btn:hover {
		background: var(--color-surface-hover);
		color: var(--color-text);
	}
</style>
