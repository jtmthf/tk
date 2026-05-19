<script lang="ts">
	import type { Task } from '@tk/core';
	import { appState } from '$lib/state/app.svelte';
	import FilePicker from '$lib/components/FilePicker.svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';

	let showFilePicker = $state(false);

	function setView(view: 'list' | 'board') {
		appState.view = view;
		if (page.url.pathname !== '/') {
			goto('/');
		}
	}

	let allTags = $derived(
		[...new Set(appState.tasks.flatMap((t: Task) => t.tags))].sort()
	);

	let allAssignees = $derived(
		[...new Set(appState.tasks.map((t: Task) => t.assignee).filter((a): a is string => !!a))].sort()
	);
</script>

<aside class="sidebar">
	<div class="section">
		<div class="view-tabs">
			<button
				class={['tab', appState.view === 'list' && 'active']}
				onclick={() => setView('list')}
			>
				List
			</button>
			<button
				class={['tab', appState.view === 'board' && 'active']}
				onclick={() => setView('board')}
			>
				Board
			</button>
		</div>
	</div>

	<div class="section">
		<h3 class="section-title">Search</h3>
		<input
			type="text"
			class="search-input"
			placeholder="Search tasks..."
			bind:value={appState.searchQuery}
		/>
	</div>

	<div class="section">
		<h3 class="section-title">Status</h3>
		<div class="filter-group">
			{#each ['todo', 'doing', 'blocked', 'review', 'done', 'cancelled'] as status (status)}
				<label class="filter-label">
					<input
						type="checkbox"
						value={status}
						bind:group={appState.statusFilter}
					/>
					<span
						class="status-dot"
						style:--status-color={
							`var(--color-status-${status})`
						}
					></span>
					{status}
				</label>
			{/each}
		</div>
	</div>

	<div class="section">
		<h3 class="section-title">Tags</h3>
		<div class="filter-group">
			{#each allTags as tag (tag)}
				<label class="filter-label">
					<input
						type="checkbox"
						value={tag}
						bind:group={appState.tagFilter}
					/>
					{tag}
				</label>
			{/each}
		</div>
	</div>

	<div class="section">
		<h3 class="section-title">Priority</h3>
		<div class="filter-group">
			{#each ['high', 'medium', 'low'] as p (p)}
				<label class="filter-label">
					<input
						type="checkbox"
						value={p}
						bind:group={appState.priorityFilter}
					/>
					{p}
				</label>
			{/each}
		</div>
	</div>

	<div class="section">
		<h3 class="section-title">Assignee</h3>
		<select class="search-input" bind:value={appState.assigneeFilter}>
			<option value="">All</option>
			{#each allAssignees as a (a)}
				<option value={a}>{a}</option>
			{/each}
		</select>
	</div>

	<div class="section">
		<button class="file-btn" onclick={() => (showFilePicker = true)}>
			Change file...
		</button>
	</div>

	<div class="section">
		<a href="/plan" class="nav-link">Plan / Graph</a>
	</div>
</aside>

{#if showFilePicker}
	<FilePicker onClose={() => (showFilePicker = false)} />
{/if}

<style>
	.sidebar {
		background: var(--color-surface);
		border-right: 1px solid var(--color-border);
		padding: var(--space-4);
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.section {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.section-title {
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.025em;
		color: var(--color-text-muted);
	}

	.view-tabs {
		display: flex;
		gap: var(--space-1);
		background: var(--color-bg);
		padding: var(--space-1);
		border-radius: var(--radius);
	}

	.tab {
		flex: 1;
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-text-muted);
	}

	.tab:hover {
		color: var(--color-text);
	}

	.tab.active {
		background: var(--color-bg);
		color: var(--color-text);
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
	}

	.search-input {
		width: 100%;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-bg);
		color: var(--color-text);
		font-size: 0.875rem;
	}

	.search-input:focus {
		outline: none;
		border-color: var(--color-accent);
	}

	.filter-group {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.filter-label {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: 0.875rem;
		color: var(--color-text-muted);
		cursor: pointer;
		padding: var(--space-1) 0;
	}

	.filter-label:hover {
		color: var(--color-text);
	}

	.status-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--status-color);
		flex-shrink: 0;
	}

	.file-btn {
		width: 100%;
		padding: var(--space-2);
		border: 1px dashed var(--color-border);
		border-radius: var(--radius);
		font-size: 0.875rem;
		color: var(--color-text-muted);
		text-align: center;
	}

	.file-btn:hover {
		border-color: var(--color-accent);
		color: var(--color-accent);
	}

	.nav-link {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-accent);
		padding: var(--space-2);
		border-radius: var(--radius);
	}

	.nav-link:hover {
		background: var(--color-surface-hover);
	}
</style>
