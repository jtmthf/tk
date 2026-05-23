<script lang="ts">
	import type { PageProps } from './$types';
	import DependencyGraph from '$lib/components/plan/DependencyGraph.svelte';

	let { data }: PageProps = $props();
</script>

<div class="plan-page">
	<h1>{data.title} — Plan</h1>

	{#if data.plan.hasCycles}
		<div class="alert alert-error">
			<strong>Cycles detected!</strong>
			{#each data.plan.cycles as cycle}
				<p>{cycle.join(' → ')}</p>
			{/each}
		</div>
	{:else}
		<div class="stats">
			<div class="stat">
				<span class="stat-value">{data.plan.waves.length}</span>
				<span class="stat-label">Waves</span>
			</div>
			<div class="stat">
				<span class="stat-value">{data.plan.criticalPath.length}</span>
				<span class="stat-label">Critical Path</span>
			</div>
			<div class="stat">
				<span class="stat-value">
					{data.plan.waves.reduce((sum, w) => sum + w.tasks.length, 0)}
				</span>
				<span class="stat-label">Tasks</span>
			</div>
		</div>

		<h2>Dependency Graph</h2>
		<DependencyGraph source={data.mermaidSource} />

		<h2>Execution Waves</h2>
		<div class="waves">
			{#each data.plan.waves as wave, i (i)}
				<div class="wave">
					<div class="wave-header">
						<span class="wave-num">Wave {i + 1}</span>
						<span class="wave-count">{wave.tasks.length} tasks</span>
					</div>
					<div class="wave-tasks">
						{#each wave.tasks as t (t.id)}
							<div
								class={[
									'wave-task',
									data.plan.criticalPath.includes(t.id) && 'critical'
								]}
							>
								<span class="wave-task-id">{t.id}</span>
								<span class="wave-task-title">{t.title}</span>
							</div>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.plan-page {
		max-width: 1200px;
		padding: var(--space-4);
	}

	h1 {
		font-size: 1.25rem;
		font-weight: 600;
		margin-bottom: var(--space-4);
	}

	h2 {
		font-size: 1rem;
		font-weight: 600;
		margin: var(--space-6) 0 var(--space-3);
	}

	.alert {
		padding: var(--space-4);
		border-radius: var(--radius-lg);
		margin-bottom: var(--space-4);
	}

	.alert-error {
		background: color-mix(in srgb, var(--color-danger) 10%, transparent);
		border: 1px solid color-mix(in srgb, var(--color-danger) 30%, transparent);
		color: var(--color-danger);
	}

	.stats {
		display: flex;
		gap: var(--space-4);
		margin-bottom: var(--space-4);
	}

	.stat {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding: var(--space-3) var(--space-4);
		background: var(--color-surface);
		border-radius: var(--radius-lg);
		border: 1px solid var(--color-border);
		min-width: 100px;
	}

	.stat-value {
		font-size: 1.5rem;
		font-weight: 700;
		color: var(--color-text);
	}

	.stat-label {
		font-size: 0.75rem;
		color: var(--color-text-muted);
		text-transform: uppercase;
		letter-spacing: 0.025em;
	}

	.waves {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.wave {
		background: var(--color-surface);
		border-radius: var(--radius-lg);
		border: 1px solid var(--color-border);
		overflow: hidden;
	}

	.wave-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-3) var(--space-4);
		background: var(--color-bg);
		border-bottom: 1px solid var(--color-border);
	}

	.wave-num {
		font-weight: 600;
		font-size: 0.875rem;
	}

	.wave-count {
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.wave-tasks {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
	}

	.wave-task {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		background: var(--color-bg);
		border-radius: var(--radius);
		border: 1px solid var(--color-border);
		font-size: 0.875rem;
	}

	.wave-task.critical {
		border-color: var(--color-accent);
		background: color-mix(in srgb, var(--color-accent) 5%, transparent);
	}

	.wave-task-id {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.wave-task-title {
		font-weight: 500;
	}
</style>
