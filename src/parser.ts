import type { TaskFile, Task, LogEntry, TaskStatus } from './types.js'
import { STATUS_FROM_MARKER, MARKER_FROM_STATUS } from './types.js'

// ─── Lexer ───────────────────────────────────────────────────────────────────

interface H1Token { kind: 'h1'; title: string }
interface H2Token { kind: 'h2'; section: string }
interface TaskToken { kind: 'task'; indent: number; status: TaskStatus; id: string; title: string }
interface MetaDepsToken { kind: 'meta_deps'; indent: number; deps: string[] }
interface MetaTagsToken { kind: 'meta_tags'; indent: number; tags: string[] }
interface MetaBlockedToken { kind: 'meta_blocked'; indent: number; reason: string }
interface MetaCancelReasonToken { kind: 'meta_cancel_reason'; indent: number; reason: string }
interface MetaLogHeaderToken { kind: 'meta_log_header'; indent: number }
interface LogEntryToken { kind: 'log_entry'; indent: number; date: string; message: string }
interface BlankToken { kind: 'blank' }

type Token =
  | H1Token | H2Token | TaskToken
  | MetaDepsToken | MetaTagsToken
  | MetaBlockedToken | MetaCancelReasonToken
  | MetaLogHeaderToken | LogEntryToken
  | BlankToken

type IndentedToken = Exclude<Token, H1Token | H2Token | BlankToken>

function hasIndent(tok: Token): tok is IndentedToken {
  return tok.kind !== 'h1' && tok.kind !== 'h2' && tok.kind !== 'blank'
}

const H1_RE = /^# (.+)$/
const H2_RE = /^## (.+)$/
// Log entry before task: `- YYYY-MM-DD — message` — must test before TASK_RE
const LOG_ENTRY_RE = /^( *)- (\d{4}-\d{2}-\d{2}) — (.+)$/
const TASK_RE = /^( *)- \[(.)\] \*\*([A-Za-z0-9]+)\*\* — (.+)$/
const META_DEPS_RE = /^( *)- deps: (.+)$/
const META_TAGS_RE = /^( *)- tags: (.+)$/
const META_BLOCKED_RE = /^( *)- blocked: (.+)$/
const META_CANCEL_REASON_RE = /^( *)- cancelReason: (.+)$/
const META_LOG_HEADER_RE = /^( *)- log:\s*$/

function csvList(s: string): string[] {
  return s.split(',').map((x) => x.trim()).filter(Boolean)
}

function lexLine(line: string): Token {
  if (line.trim() === '') return { kind: 'blank' }

  let m: RegExpExecArray | null

  if ((m = H1_RE.exec(line))) return { kind: 'h1', title: m[1]!.trim() }
  if ((m = H2_RE.exec(line))) return { kind: 'h2', section: m[1]!.trim() }

  if ((m = LOG_ENTRY_RE.exec(line)))
    return { kind: 'log_entry', indent: m[1]!.length, date: m[2]!, message: m[3]!.trim() }

  if ((m = TASK_RE.exec(line))) {
    const status = STATUS_FROM_MARKER[m[2]!]
    if (status !== undefined)
      return { kind: 'task', indent: m[1]!.length, status, id: m[3]!, title: m[4]!.trim() }
  }

  if ((m = META_LOG_HEADER_RE.exec(line))) return { kind: 'meta_log_header', indent: m[1]!.length }
  if ((m = META_DEPS_RE.exec(line))) return { kind: 'meta_deps', indent: m[1]!.length, deps: csvList(m[2]!) }
  if ((m = META_TAGS_RE.exec(line))) return { kind: 'meta_tags', indent: m[1]!.length, tags: csvList(m[2]!) }
  if ((m = META_BLOCKED_RE.exec(line))) return { kind: 'meta_blocked', indent: m[1]!.length, reason: m[2]!.trim() }
  if ((m = META_CANCEL_REASON_RE.exec(line))) return { kind: 'meta_cancel_reason', indent: m[1]!.length, reason: m[2]!.trim() }

  return { kind: 'blank' }
}

function lex(content: string): Token[] {
  return content.split('\n').map(lexLine)
}

// ─── Parser ──────────────────────────────────────────────────────────────────

class Parser {
  private readonly tokens: Token[]
  private pos = 0

  constructor(tokens: Token[]) {
    this.tokens = tokens
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos]
  }

  private consume(): Token {
    const tok = this.tokens[this.pos++]
    if (tok === undefined) throw new Error('Unexpected end of input')
    return tok
  }

  private skipBlanks(): void {
    while (this.pos < this.tokens.length && this.tokens[this.pos]!.kind === 'blank') {
      this.pos++
    }
  }

  // After a blank line, peek ahead to see if the next non-blank token is at
  // or beyond `minIndent`. Restores position if not, returning false.
  private blankThenIndentAtLeast(minIndent: number): boolean {
    const saved = this.pos
    this.skipBlanks()
    const next = this.peek()
    if (!next || !hasIndent(next) || next.indent < minIndent) {
      this.pos = saved
      return false
    }
    return true
  }

  parseFile(): TaskFile {
    let title = ''
    let tasks: Task[] = []

    while (this.pos < this.tokens.length) {
      this.skipBlanks()
      const tok = this.peek()
      if (!tok) break

      if (tok.kind === 'h1') {
        this.consume()
        title = tok.title
      } else if (tok.kind === 'h2') {
        this.consume()
        if (tok.section === 'Tasks') {
          tasks = this.parseTasks(0)
        }
      } else {
        this.consume()
      }
    }

    return { title, tasks }
  }

  private parseTasks(indent: number): Task[] {
    const tasks: Task[] = []

    while (this.pos < this.tokens.length) {
      this.skipBlanks()
      const tok = this.peek()
      if (!tok || tok.kind === 'h2') break
      if (tok.kind !== 'task' || tok.indent !== indent) break
      tasks.push(this.parseTask(indent))
    }

    return tasks
  }

  private parseTask(indent: number, parentId?: string): Task {
    const tok = this.consume()
    if (tok.kind !== 'task') throw new Error(`Expected task, got ${tok.kind}`)

    const task: Task = {
      id: tok.id,
      title: tok.title,
      status: tok.status,
      deps: [],
      tags: [],
      log: [],
      subtasks: [],
      ...(parentId !== undefined && { parent: parentId }),
    }

    this.parseMetaInto(task, indent)
    return task
  }

  private parseMetaInto(task: Task, taskIndent: number): void {
    const childIndent = taskIndent + 2

    while (this.pos < this.tokens.length) {
      const tok = this.peek()
      if (!tok) break

      if (tok.kind === 'blank') {
        if (!this.blankThenIndentAtLeast(childIndent)) return
        continue
      }

      if (tok.kind === 'h1' || tok.kind === 'h2') return
      if (!hasIndent(tok) || tok.indent < childIndent) return
      if (tok.indent > childIndent) { this.consume(); continue }

      // tok.indent === childIndent
      this.consume()

      switch (tok.kind) {
        case 'task': {
          const subtask = this.parseTaskFromToken(tok, childIndent, task.id)
          task.subtasks.push(subtask)
          break
        }
        case 'meta_deps':
          task.deps = tok.deps
          break
        case 'meta_tags':
          task.tags = tok.tags
          break
        case 'meta_blocked':
          task.blocked = tok.reason
          break
        case 'meta_cancel_reason':
          task.cancelReason = tok.reason
          break
        case 'meta_log_header':
          task.log = this.parseLogEntries(childIndent + 2)
          break
      }
    }
  }

  // Creates a Task from an already-consumed TaskToken, then parses its children.
  private parseTaskFromToken(tok: TaskToken, indent: number, parentId: string): Task {
    const task: Task = {
      id: tok.id,
      title: tok.title,
      status: tok.status,
      deps: [],
      tags: [],
      log: [],
      subtasks: [],
      parent: parentId,
    }
    this.parseMetaInto(task, indent)
    return task
  }

  private parseLogEntries(indent: number): LogEntry[] {
    const entries: LogEntry[] = []

    while (this.pos < this.tokens.length) {
      const tok = this.peek()
      if (!tok) break

      if (tok.kind === 'blank') {
        if (!this.blankThenIndentAtLeast(indent)) break
        continue
      }

      if (tok.kind !== 'log_entry' || tok.indent !== indent) break
      this.consume()
      entries.push({ date: tok.date, message: tok.message })
    }

    return entries
  }
}

// ─── Serializer ──────────────────────────────────────────────────────────────

const EM_DASH = '—'

function serializeTask(task: Task, indent: number): string {
  const pad = ' '.repeat(indent)
  const metaPad = ' '.repeat(indent + 2)
  const logPad = ' '.repeat(indent + 4)
  const marker = MARKER_FROM_STATUS[task.status]
  const lines: string[] = []

  lines.push(`${pad}- [${marker}] **${task.id}** ${EM_DASH} ${task.title}`)

  if (task.deps.length > 0) lines.push(`${metaPad}- deps: ${task.deps.join(', ')}`)
  if (task.tags.length > 0) lines.push(`${metaPad}- tags: ${task.tags.join(', ')}`)
  if (task.blocked) lines.push(`${metaPad}- blocked: ${task.blocked}`)
  if (task.cancelReason) lines.push(`${metaPad}- cancelReason: ${task.cancelReason}`)

  if (task.log.length > 0) {
    lines.push(`${metaPad}- log:`)
    for (const entry of task.log) {
      lines.push(`${logPad}- ${entry.date} ${EM_DASH} ${entry.message}`)
    }
  }

  for (const subtask of task.subtasks) {
    lines.push(serializeTask(subtask, indent + 2))
  }

  return lines.join('\n')
}

// ─── Public API ──────────────────────────────────────────────────────────────

export function parse(content: string): TaskFile {
  return new Parser(lex(content)).parseFile()
}

export function serialize(file: TaskFile): string {
  const lines: string[] = []

  lines.push(`# ${file.title}`)
  lines.push('')
  lines.push('## Tasks')
  lines.push('')

  for (const task of file.tasks) {
    lines.push(serializeTask(task, 0))
    lines.push('')
  }

  lines.push('## Legend')
  lines.push(`[ ] todo ${EM_DASH} [>] doing ${EM_DASH} [x] done ${EM_DASH} [!] blocked ${EM_DASH} [-] cancelled ${EM_DASH} [?] needs review`)

  return lines.join('\n')
}
