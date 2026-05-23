<script lang="ts">
	import '../app.css';
	import type { LayoutProps } from './$types';
	import { appState } from '$lib/state/app.svelte';
	import HeaderBar from '$lib/components/layout/HeaderBar.svelte';
	import Sidebar from '$lib/components/layout/Sidebar.svelte';
	import TaskDetail from '$lib/components/detail/TaskDetail.svelte';

	let { data, children }: LayoutProps = $props();

	$effect(() => {
		appState.tasks = data.tasks;
	});

	let selectedTask = $derived(appState.tasks.find((t) => t.id === appState.selectedTaskId));
</script>

<svelte:window onkeydown={(e) => {
	if (e.key === 'Escape') {
		appState.selectedTaskId = null;
	}
}} />

<div class="app">
	<HeaderBar title={data.title} filePath={data.filePath} />
	<div class="body">
		<Sidebar />
		<main>
			{@render children()}
		</main>
	</div>
	{#if selectedTask}
		<TaskDetail task={selectedTask} onClose={() => (appState.selectedTaskId = null)} />
	{/if}
</div>

<style>
	.app {
		display: grid;
		grid-template-rows: var(--header-height) 1fr;
		height: 100dvh;
		overflow: hidden;
	}

	.body {
		display: grid;
		grid-template-columns: var(--sidebar-width) 1fr;
		overflow: hidden;
	}

	main {
		overflow: auto;
		padding: var(--space-4);
		background: var(--color-bg);
	}

	@media (max-width: 768px) {
		.body {
			grid-template-columns: 1fr;
		}
	}
</style>
