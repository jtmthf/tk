import { load as loadTkFile, save as saveTkFile, flatten } from '@tk/core';
import type { TaskFile, Task } from '@tk/core';
import type { Cookies } from '@sveltejs/kit';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const TK_FILE_COOKIE = 'tk_file';

export function getFilePath(cookies: Cookies): string {
  const fromCookie = cookies.get(TK_FILE_COOKIE);
  if (fromCookie) return fromCookie;
  return process.env.TK_FILE ?? './tasks.tk';
}

export function setFilePath(cookies: Cookies, path: string): void {
  if (!path.endsWith('.tk')) {
    throw new Error('File must be a .tk file');
  }
  cookies.set(TK_FILE_COOKIE, path, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax'
  });
}

export function loadFile(filePath: string) {
  const file = loadTkFile(filePath);
  return {
    file,
    tasks: flatten(file.tasks) as Task[],
    title: file.title,
    filePath
  };
}

export function saveFile(filePath: string, file: TaskFile): void {
  saveTkFile(filePath, file);
}

export function listFiles(dir: string = process.cwd()): { name: string; path: string }[] {
  const resolved = resolve(dir);
  const base = resolve(process.cwd());
  if (!resolved.startsWith(base)) {
    throw new Error('Directory traversal blocked');
  }

  return readdirSync(resolved)
    .filter((f) => f.endsWith('.tk'))
    .map((f) => ({ name: f, path: join(resolved, f) }));
}
