#!/usr/bin/env node
import { Command } from 'commander';
import { resolveFilePath } from './config.ts';
import { registerAdd } from './commands/add.ts';
import { registerBlock } from './commands/block.ts';
import { registerBulk } from './commands/bulk.ts';
import { registerCancel } from './commands/cancel.ts';
import { registerDelete } from './commands/delete.ts';
import { registerInit } from './commands/init.ts';
import { registerDeps } from './commands/deps.ts';
import { registerDone } from './commands/done.ts';
import { registerEdit } from './commands/edit.ts';
import { registerExport } from './commands/export.ts';
import { registerImport } from './commands/import.ts';
import { registerList } from './commands/list.ts';
import { registerLog } from './commands/log.ts';
import { registerNext } from './commands/next.ts';
import { registerPlan } from './commands/plan.ts';
import { registerReview } from './commands/review.ts';
import { registerSearch } from './commands/search.ts';
import { registerShow } from './commands/show.ts';
import { registerStart } from './commands/start.ts';
import { registerTree } from './commands/tree.ts';
import { registerUnblock } from './commands/unblock.ts';

const program = new Command();

program
  .name('tk')
  .description('Text-based task tracker for humans and agents')
  .version('0.1.0')
  .option('--file <path>', 'path to the .tk file (overrides TK_FILE env var)')
  .hook('preAction', (thisCommand) => {
    const opts = thisCommand.opts<{ file?: string }>();
    process.env._TK_FILE = resolveFilePath(opts.file);
  });

registerList(program);
registerShow(program);
registerNext(program);
registerPlan(program);
registerTree(program);
registerDeps(program);
registerAdd(program);
registerStart(program);
registerDone(program);
registerBlock(program);
registerUnblock(program);
registerReview(program);
registerCancel(program);
registerDelete(program);
registerEdit(program);
registerBulk(program);
registerInit(program);
registerLog(program);
registerSearch(program);
registerExport(program);
registerImport(program);

program.parse();
