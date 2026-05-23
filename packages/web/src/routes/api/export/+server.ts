import { exportToCSV, exportToJSON } from '@tk/core';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
  const format = url.searchParams.get('format') ?? 'json';
  const { getFilePath, loadFile } = await import('$lib/server/tk-file');
  const { tasks, title } = loadFile(getFilePath(cookies));

  const filename = `${title.replace(/\s+/g, '_')}_export.${format}`;

  if (format === 'csv') {
    return new Response(exportToCSV(tasks), {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="${filename}"`
      }
    });
  }

  return new Response(exportToJSON(tasks, title), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="${filename}"`
    }
  });
};
