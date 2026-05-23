<script lang="ts">
	import type { Attachment } from 'svelte/attachments';

	let { source }: { source: string } = $props();

	function renderMermaid(src: string): Attachment {
		return (element) => {
			const el = element as HTMLDivElement;
			el.textContent = 'Loading graph...';
			el.className = 'mermaid-container';

			let cancelled = false;

			(async () => {
				try {
					const mermaid = await import('mermaid');
					if (cancelled) return;

					mermaid.default.initialize({ startOnLoad: false, theme: 'default' });
					const { svg } = await mermaid.default.render('mermaid-' + Date.now(), src);
					if (cancelled) return;

					el.innerHTML = svg;
				} catch (err) {
					if (cancelled) return;
					el.innerHTML = `<div class="error">Failed to render graph: ${String(err)}</div>`;
				}
			})();

			return () => {
				cancelled = true;
			};
		};
	}
</script>

<div class="graph-wrapper">
	<div {@attach renderMermaid(source)}></div>
</div>

<style>
	.graph-wrapper {
		background: var(--color-surface);
		border-radius: var(--radius-lg);
		border: 1px solid var(--color-border);
		padding: var(--space-4);
		overflow: auto;
		min-height: 200px;
	}

	:global(.mermaid-container) {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 200px;
		color: var(--color-text-muted);
	}

	:global(.mermaid-container svg) {
		max-width: 100%;
		height: auto;
	}

	:global(.mermaid-container .error) {
		color: var(--color-danger);
		padding: var(--space-4);
	}
</style>
