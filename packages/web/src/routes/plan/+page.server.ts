import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getFilePath, loadFile } from '$lib/server/tk-file';
import { computePlan, toMermaid } from '@tk/core';

export const load: PageServerLoad = async ({ url, cookies }) => {
  try {
    const filePath = getFilePath(cookies);
    const { file, tasks } = loadFile(filePath);
    const targetId = url.searchParams.get('task') || undefined;

    const plan = computePlan(tasks, targetId);
    const mermaidSource = toMermaid(tasks, plan.criticalPath, targetId);

    return {
      title: file.title,
      plan,
      mermaidSource
    };
  } catch (err) {
    throw error(500, { message: String(err) });
  }
};
