import { fail } from '@sveltejs/kit';
import type { Actions } from './$types';
import { getFilePath, loadFile, saveFile, setFilePath } from '$lib/server/tk-file';
import {
  createTask,
  startTask,
  completeTask,
  blockTask,
  unblockTask,
  cancelTask,
  markForReview,
  editTask,
  deleteTask,
  addLogEntry,
  bulkUpdateTasks,
  importFromCSV,
  importFromJSON,
  mergeTasks
} from '@tk/core';

function withFile<T>(cookies: import('@sveltejs/kit').Cookies, fn: (filePath: string, file: ReturnType<typeof loadFile>['file']) => T): T {
  const filePath = getFilePath(cookies);
  const { file } = loadFile(filePath);
  const result = fn(filePath, file);
  saveFile(filePath, file);
  return result;
}

export const actions = {
  create: async ({ request, cookies }) => {
    const data = await request.formData();
    const title = data.get('title')?.toString() ?? '';
    if (!title.trim()) return fail(400, { error: 'Title is required' });

    const task = withFile(cookies, (_fp, file) =>
      createTask(file, title, {
        parent: data.get('parent')?.toString() || undefined,
        deps: data.get('deps')?.toString()?.split(',').filter(Boolean),
        tags: data.get('tags')?.toString()?.split(',').filter(Boolean),
        priority: data.get('priority')?.toString() as any,
        due: data.get('due')?.toString() || undefined,
        assignee: data.get('assignee')?.toString() || undefined
      })
    );

    return { success: true, task };
  },

  start: async ({ request, cookies }) => {
    const data = await request.formData();
    const id = data.get('taskId')?.toString() ?? '';
    withFile(cookies, (_fp, file) => startTask(file, id));
    return { success: true };
  },

  done: async ({ request, cookies }) => {
    const data = await request.formData();
    const id = data.get('taskId')?.toString() ?? '';
    withFile(cookies, (_fp, file) => completeTask(file, id));
    return { success: true };
  },

  block: async ({ request, cookies }) => {
    const data = await request.formData();
    const id = data.get('taskId')?.toString() ?? '';
    const reason = data.get('reason')?.toString() ?? '';
    if (!reason.trim()) return fail(400, { error: 'Reason is required' });
    withFile(cookies, (_fp, file) => blockTask(file, id, reason));
    return { success: true };
  },

  unblock: async ({ request, cookies }) => {
    const data = await request.formData();
    const id = data.get('taskId')?.toString() ?? '';
    withFile(cookies, (_fp, file) => unblockTask(file, id));
    return { success: true };
  },

  cancel: async ({ request, cookies }) => {
    const data = await request.formData();
    const id = data.get('taskId')?.toString() ?? '';
    const reason = data.get('reason')?.toString();
    withFile(cookies, (_fp, file) => cancelTask(file, id, reason || undefined));
    return { success: true };
  },

  review: async ({ request, cookies }) => {
    const data = await request.formData();
    const id = data.get('taskId')?.toString() ?? '';
    withFile(cookies, (_fp, file) => markForReview(file, id));
    return { success: true };
  },

  edit: async ({ request, cookies }) => {
    const data = await request.formData();
    const id = data.get('taskId')?.toString() ?? '';
    const changes: Record<string, unknown> = {};

    const title = data.get('title')?.toString();
    if (title !== undefined) changes.title = title;

    const deps = data.get('deps')?.toString();
    if (deps !== undefined) changes.deps = deps ? deps.split(',').filter(Boolean) : [];

    const tags = data.get('tags')?.toString();
    if (tags !== undefined) changes.tags = tags ? tags.split(',').filter(Boolean) : [];

    const priority = data.get('priority')?.toString();
    if (priority !== undefined) changes.priority = priority as any;

    const due = data.get('due')?.toString();
    if (due !== undefined) changes.due = due || undefined;

    const assignee = data.get('assignee')?.toString();
    if (assignee !== undefined) changes.assignee = assignee || undefined;

    withFile(cookies, (_fp, file) => editTask(file, id, changes as any));
    return { success: true };
  },

  delete: async ({ request, cookies }) => {
    const data = await request.formData();
    const id = data.get('taskId')?.toString() ?? '';
    withFile(cookies, (_fp, file) => deleteTask(file, id, { force: true }));
    return { success: true };
  },

  log: async ({ request, cookies }) => {
    const data = await request.formData();
    const id = data.get('taskId')?.toString() ?? '';
    const message = data.get('message')?.toString() ?? '';
    if (!message.trim()) return fail(400, { error: 'Message is required' });
    withFile(cookies, (_fp, file) => addLogEntry(file, id, message));
    return { success: true };
  },

  bulk: async ({ request, cookies }) => {
    const data = await request.formData();
    const idsStr = data.get('ids')?.toString() ?? '';
    const ids = idsStr.split(',').filter(Boolean);
    if (ids.length === 0) return fail(400, { error: 'No tasks selected' });

    const opts: Record<string, unknown> = { ids };
    const status = data.get('status')?.toString();
    if (status) opts.status = status;
    const tagAdd = data.get('tagAdd')?.toString();
    if (tagAdd) opts.addTags = tagAdd.split(',').filter(Boolean);
    const tagRm = data.get('tagRm')?.toString();
    if (tagRm) opts.removeTags = tagRm.split(',').filter(Boolean);
    const depAdd = data.get('depAdd')?.toString();
    if (depAdd) opts.addDeps = depAdd.split(',').filter(Boolean);
    const depRm = data.get('depRm')?.toString();
    if (depRm) opts.removeDeps = depRm.split(',').filter(Boolean);
    const reason = data.get('reason')?.toString();
    if (reason) opts.reason = reason;

    withFile(cookies, (_fp, file) => bulkUpdateTasks(file, opts as any));
    return { success: true };
  },

  changeFile: async ({ request, cookies }) => {
    const data = await request.formData();
    const path = data.get('filePath')?.toString() ?? '';
    if (!path.endsWith('.tk')) {
      return fail(400, { error: 'File must be a .tk file' });
    }
    setFilePath(cookies, path);
    return { success: true };
  },

  import: async ({ request, cookies }) => {
    const data = await request.formData();
    const file = data.get('file') as File | null;
    const format = data.get('format')?.toString() ?? 'json';
    const mode = data.get('mode')?.toString() ?? 'merge';

    if (!file) return fail(400, { error: 'No file uploaded' });

    const content = await file.text();
    const filePath = getFilePath(cookies);
    const { file: tkFile } = loadFile(filePath);

    let imported: import('@tk/core').Task[];
    let title: string | undefined;

    if (format === 'csv') {
      imported = importFromCSV(content);
    } else {
      const result = importFromJSON(content);
      imported = result.tasks;
      title = result.title;
    }

    if (mode === 'replace') {
      tkFile.tasks = imported;
      if (title) tkFile.title = title;
    } else {
      mergeTasks(tkFile, imported);
    }

    saveFile(filePath, tkFile);
    return { success: true };
  }
} satisfies Actions;
