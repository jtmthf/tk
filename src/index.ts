#!/usr/bin/env node
import { Command } from 'commander'
import { resolveFilePath } from './config.js'
import { registerAdd } from './commands/add.js'
import { registerBlock } from './commands/block.js'
import { registerCancel } from './commands/cancel.js'
import { registerDeps } from './commands/deps.js'
import { registerDone } from './commands/done.js'
import { registerEdit } from './commands/edit.js'
import { registerList } from './commands/list.js'
import { registerLog } from './commands/log.js'
import { registerNext } from './commands/next.js'
import { registerReview } from './commands/review.js'
import { registerSearch } from './commands/search.js'
import { registerShow } from './commands/show.js'
import { registerStart } from './commands/start.js'
import { registerTree } from './commands/tree.js'
import { registerUnblock } from './commands/unblock.js'

const program = new Command()

program
  .name('tasks')
  .description('Text-based task tracker for humans and agents')
  .version('0.1.0')
  .option('--file <path>', 'path to the .tk file (overrides TK_FILE env var)')
  .hook('preAction', (thisCommand) => {
    const opts = thisCommand.opts<{ file?: string }>()
    process.env['_TK_FILE'] = resolveFilePath(opts.file)
  })

registerList(program)
registerShow(program)
registerNext(program)
registerTree(program)
registerDeps(program)
registerAdd(program)
registerStart(program)
registerDone(program)
registerBlock(program)
registerUnblock(program)
registerReview(program)
registerCancel(program)
registerEdit(program)
registerLog(program)
registerSearch(program)

program.parse()
