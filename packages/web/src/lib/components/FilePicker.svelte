<script lang="ts">
	let { onClose }: { onClose: () => void } = $props();

	let files = $state<{ name: string; path: string }[]>([]);
	let loading = $state(true);
	let error = $state('');

	$effect(() => {
		fetch('/api/files')
			.then((r) => r.json())
			.then((data) => {
				files = data;
				loading = false;
			})
			.catch((e) => {
				error = String(e);
				loading = false;
			});
	});

	async function selectFile(path: string) {
		const form = new FormData();
		form.append('filePath', path);
		await fetch('/?/changeFile', {
			method: 'POST',
			body: form
		});
		window.location.reload();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') onClose();
	}
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="overlay" onclick={onClose} onkeydown={handleKeydown}>
	<div class="modal" onclick={(e) => e.stopPropagation()}>
		<div class="header">
			<h2>Select a .tk file</h2>
			<button class="close" onclick={onClose} aria-label="Close">&times;</button>
		</div>
		<div class="body">
			{#if loading}
				<p class="muted">Loading files...</p>
			{:else if error}
				<p class="error">{error}</p>
			{:else if files.length === 0}
				<p class="muted">No .tk files found in current directory.</p>
			{:else}
				<ul class="file-list">
					{#each files as file (file.path)}
						<li>
							<button class="file-item" onclick={() => selectFile(file.path)}>
								<span class="file-name">{file.name}</span>
								<span class="file-path">{file.path}</span>
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</div>
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
		padding: var(--space-4);
	}

	.modal {
		background: var(--color-bg);
		border-radius: var(--radius-lg);
		box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
		width: 100%;
		max-width: 480px;
		max-height: 60dvh;
		display: flex;
		flex-direction: column;
	}

	.header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-4);
		border-bottom: 1px solid var(--color-border);
	}

	.header h2 {
		font-size: 1rem;
		font-weight: 600;
	}

	.close {
		font-size: 1.25rem;
		color: var(--color-text-muted);
		padding: var(--space-1);
	}

	.close:hover {
		color: var(--color-text);
	}

	.body {
		overflow-y: auto;
		padding: var(--space-2);
	}

	.muted {
		color: var(--color-text-muted);
		padding: var(--space-4);
		text-align: center;
	}

	.error {
		color: var(--color-danger);
		padding: var(--space-4);
	}

	.file-list {
		list-style: none;
	}

	.file-item {
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		padding: var(--space-3);
		border-radius: var(--radius);
		gap: var(--space-1);
		text-align: left;
	}

	.file-item:hover {
		background: var(--color-surface-hover);
	}

	.file-name {
		font-weight: 500;
		font-size: 0.875rem;
	}

	.file-path {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		font-family: var(--font-mono);
	}
</style>
