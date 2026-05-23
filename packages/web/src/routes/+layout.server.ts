import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { getFilePath, loadFile } from '$lib/server/tk-file';

export const load: LayoutServerLoad = async ({ cookies }) => {
  try {
    const filePath = getFilePath(cookies);
    const result = loadFile(filePath);
    return {
      tasks: result.tasks,
      title: result.title,
      filePath: result.filePath
    };
  } catch (err) {
    throw error(500, { message: String(err) });
  }
};
