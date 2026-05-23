<script lang="ts">
	import { appState } from '$lib/state/app.svelte';

	let { title, filePath }: { title: string; filePath: string } = $props();

	let isDark = $state(false);

	function toggleTheme() {
		isDark = !isDark;
		document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
	}

	let fileName = $derived(filePath.split('/').pop() ?? filePath);
</script>

<header class="header">
	<div class="left">
		<h1 class="title">{title}</h1>
		<span class="file">{fileName}</span>
	</div>
	<div class="right">
		<button class="theme-btn" onclick={toggleTheme} title="Toggle theme">
			{isDark ? '☀️' : '🌙'}
		</button>
	</div>
</header>

<style>
	.header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 var(--space-4);
		background: var(--color-surface);
		border-bottom: 1px solid var(--color-border);
		gap: var(--space-3);
	}

	.left {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-width: 0;
	}

	.title {
		font-size: 0.875rem;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.file {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		font-family: var(--font-mono);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.right {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		flex-shrink: 0;
	}

	.theme-btn {
		padding: var(--space-1) var(--space-2);
		border-radius: var(--radius);
		font-size: 0.875rem;
	}

	.theme-btn:hover {
		background: var(--color-surface-hover);
	}
</style>
