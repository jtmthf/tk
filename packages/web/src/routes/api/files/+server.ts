import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { listFiles } from '$lib/server/tk-file';

export const GET: RequestHandler = async ({ url }) => {
  const dir = url.searchParams.get('dir') || undefined;
  try {
    const files = listFiles(dir);
    return json(files);
  } catch (err) {
    throw error(400, { message: String(err) });
  }
};
