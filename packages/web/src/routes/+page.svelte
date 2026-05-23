<script lang="ts">
	import { appState } from '$lib/state/app.svelte';
	import TaskList from '$lib/components/list/TaskList.svelte';
	import KanbanBoard from '$lib/components/board/KanbanBoard.svelte';

	let { data }: { data: { tasks: import('@tk/core').Task[] } } = $props();
</script>

{#if appState.view === 'list'}
	<TaskList tasks={data.tasks} />
{:else}
	<KanbanBoard tasks={data.tasks} />
{/if}
