<script lang="ts">
	import type { Task } from '@tk/core';
	import StatusTransitions from './StatusTransitions.svelte';
	import PropertyEditor from './PropertyEditor.svelte';
	import SubtaskList from './SubtaskList.svelte';
	import LogViewer from './LogViewer.svelte';

	let { task, onClose }: { task: Task; onClose: () => void } = $props();
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="backdrop" onclick={onClose}>
	<div class="panel" onclick={(e) => e.stopPropagation()}>
		<div class="panel-header">
			<span class="task-id">{task.id}</span>
			<button class="close-btn" onclick={onClose} aria-label="Close">&times;</button>
		</div>
		<StatusTransitions {task} />
		<PropertyEditor {task} />
		<SubtaskList {task} />
		<LogViewer {task} />
	</div>
</div>

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.3);
		z-index: 50;
		display: flex;
		justify-content: flex-end;
	}

	.panel {
		width: 420px;
		max-width: 100%;
		height: 100%;
		background: var(--color-bg);
		border-left: 1px solid var(--color-border);
		overflow-y: auto;
		padding: var(--space-4);
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
		box-shadow: -4px 0 20px rgba(0, 0, 0, 0.1);
	}

	.panel-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.task-id {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--color-text-muted);
		font-weight: 600;
	}

	.close-btn {
		font-size: 1.5rem;
		color: var(--color-text-muted);
		line-height: 1;
	}

	.close-btn:hover {
		color: var(--color-text);
	}

	@media (max-width: 768px) {
		.panel {
			width: 100%;
		}
	}
</style>
