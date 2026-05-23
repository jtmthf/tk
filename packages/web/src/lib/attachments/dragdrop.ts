import type { Attachment } from 'svelte/attachments';

export function draggable(opts: { taskId: string; sourceStatus: string }): Attachment {
	return (element) => {
		const el = element as HTMLElement;
		el.draggable = true;
		el.style.touchAction = 'none';

		const onDragStart = (e: Event) => {
			const ev = e as DragEvent;
			if (!ev.dataTransfer) return;
			ev.dataTransfer.effectAllowed = 'move';
			ev.dataTransfer.setData(
				'text/plain',
				JSON.stringify({ taskId: opts.taskId, sourceStatus: opts.sourceStatus })
			);
			el.classList.add('dragging');
		};

		const onDragEnd = () => {
			el.classList.remove('dragging');
		};

		el.addEventListener('dragstart', onDragStart);
		el.addEventListener('dragend', onDragEnd);

		return () => {
			el.removeEventListener('dragstart', onDragStart);
			el.removeEventListener('dragend', onDragEnd);
		};
	};
}

export function droppable(opts: { status: string; onDrop: (taskId: string) => void }): Attachment {
	return (element) => {
		const el = element as HTMLElement;

		const onDragOver = (e: Event) => {
			const ev = e as DragEvent;
			ev.preventDefault();
			if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
			el.classList.add('drop-target');
		};

		const onDragLeave = () => {
			el.classList.remove('drop-target');
		};

		const onDrop = (e: Event) => {
			const ev = e as DragEvent;
			ev.preventDefault();
			el.classList.remove('drop-target');
			const data = ev.dataTransfer?.getData('text/plain');
			if (!data) return;
			try {
				const parsed = JSON.parse(data);
				if (parsed.sourceStatus !== opts.status) {
					opts.onDrop(parsed.taskId);
				}
			} catch {
				/* ignore */
			}
		};

		el.addEventListener('dragover', onDragOver);
		el.addEventListener('dragleave', onDragLeave);
		el.addEventListener('drop', onDrop);

		return () => {
			el.removeEventListener('dragover', onDragOver);
			el.removeEventListener('dragleave', onDragLeave);
			el.removeEventListener('drop', onDrop);
		};
	};
}
