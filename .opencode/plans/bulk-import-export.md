# Plan: Variadic Commands, Bulk Operations, Import, and Export for TK

## Objective

Add four capabilities to the TK CLI:

1. **Variadic commands** — existing mutating commands accept multiple task IDs
2. **Bulk operations** (`tk bulk`) — apply multiple changes (status + metadata + log) to one or more tasks in a single command
3. **Export** (`tk export`) — serialize tasks to CSV or JSON
4. **Import** (`tk import`) — create/update tasks from CSV or JSON input

## Requirements Snapshot

- **R1:** `tk start <ids...>` marks multiple tasks as doing in one command. All mutating commands accept variadic IDs.
- **R2:** `tk block <ids...> --reason <r>`, `tk cancel <ids...> --reason <r>`, `tk log <ids...> --message <msg>` use option syntax instead of positional reason/message. This is a breaking change accepted for v0.1.0.
- **R3:** `tk bulk <ids...>` applies combined status + metadata + log changes to all specified task IDs in one invocation. Conflicting status flags (e.g., `--start` and `--done`) produce a clear error.
- **R4:** `tk export` outputs tasks in JSON (TaskFile structure) or CSV (flat rows, subtasks included with parent reference). Supports filtering as `tk list` does. Default format: JSON. Default output: stdout.
- **R5:** `tk import <file>` reads CSV or JSON and upserts by ID. Supports `--dry-run` for preview and `--replace` to clear first (default is merge/upsert).
- **R6:** CSV round-trips: log entries, deps, and tags stored as JSON strings in cells.
- **R7:** All new business logic (bulk, export, import) lives in `@tk/core`. Variadic command changes are CLI-only (loop over IDs, call existing core ops).
- **R8:** Existing behavior and APIs must not break except for the 3 documented syntax changes. All existing tests must continue to pass.

## Scope

In scope:

- 9 variadic command upgrades: `start`, `done`, `review`, `unblock`, `delete`, `edit`, `block` (option syntax), `cancel` (option syntax), `log` (option syntax)
- `tk bulk <ids...>` with flags for status transitions, metadata changes, and log entries
- `tk export [--format csv|json] [--output <file>]` with existing list filters
- `tk import <file> [--format csv|json] [--dry-run] [--replace]` with upsert-by-ID
- Core functions: `bulkUpdateTasks()`, `exportToCSV()`, `exportToJSON()`, `importFromCSV()`, `importFromJSON()`, `mergeTasks()`
- Minor core change: optional `id` field on `CreateTaskOptions`
- Tests covering all new core functions, variadic command behavior, and CLI commands

Out of scope:

- Variadic `add` command (each task needs its own title, different pattern)
- Pivot table or relational CSV output
- Spreadsheet export (xlsx)
- Import from other task tracker formats
- Interactive bulk editing via $EDITOR
- Bulk operations on tasks selected by query/filter rather than explicit IDs

## Breaking Changes (v0.1.0 — no published users)

| Command  | Old                       | New                                           |
| -------- | ------------------------- | --------------------------------------------- |
| `block`  | `tk block <id> <reason>`  | `tk block <ids...> --reason <reason>`         |
| `cancel` | `tk cancel <id> [reason]` | `tk cancel <ids...> --reason <reason>`        |
| `log`    | `tk log <id> <message>`   | `tk log <ids...> --message <msg>` (also `-m`) |

The `--message` flag on `log` uses `-m` as short form. The existing status commands (`start`, `done`, `review`, `unblock`) already use `-m, --message`.

## Risks and Areas Requiring Care

- **Bulk edit auto-blocking:** When bulk-adding deps to a doing task, core's `editTask` auto-blocks it. This is correct per-task behavior but may surprise users if applied to many tasks at once.
- **CSV round-trip fidelity:** JSON-in-cell requires proper RFC 4180 escaping (quotes, commas, newlines in JSON).
- **Import upsert semantics:** If imported parent doesn't exist, make task top-level with a warning. Reconstruct subtask nesting after import.
- **Merge preserves existing tasks:** Tasks in the file not in the import are left untouched.
- **Variadic error handling:** If one ID in a variadic list fails, earlier IDs have already been mutated in memory. The CLI won't save on error (matching existing behavior), so partial mutations are discarded. This is acceptable.
- **Commander.js variadic behavior:** `<ids...>` captures ALL remaining positional arguments. This is why `block`/`cancel`/`log` must switch reason/message to option syntax.

---

## Core Concepts

### Variadic pattern (used in 9 commands)

```typescript
// Before
.command('start <id>')
.action((filePath, id: string, opts) => {
  const file = load(filePath)
  coreStartTask(file, id, ...)
  save(filePath, file)
})

// After
.command('start <ids...>')
.action((filePath, ids: string[], opts) => {
  const file = load(filePath)
  for (const id of ids) {
    coreStartTask(file, id, ...)
  }
  save(filePath, file)
  out(`Started ${ids.join(', ')}`)
})
```

No core changes needed for variadic commands — just a loop in the CLI layer.

### Bulk update order (tk bulk command)

When `tk bulk T1 T2 --start --tag-add backend --log "picked up"` is invoked, for each task ID:

1. Apply status transition (startTask) if a status flag is set
2. Apply metadata changes (tags, deps, priority, due, assignee) via EditTaskChanges
3. Append log entry if `--log` is provided
4. If `--message` is provided, pass it as opts.message to the status function

Only one status flag may be specified per invocation.

### Bulk flags

```
--start                        Mark as doing
--done                         Mark as done
--block --block-reason <r>     Mark as blocked with reason
--unblock                      Clear block (restore prior status)
--cancel --cancel-reason <r>   Mark as cancelled with optional reason
--review                       Mark for review

--tag-add <tags>               Append tags (comma-separated)
--tag-rm <tags>                Remove tags (comma-separated)
--dep-add <ids>                Append dependencies
--dep-rm <ids>                 Remove dependencies
--priority <level>             Set priority (high/medium/low)
--clear-priority               Remove priority
--due <date>                   Set due date (YYYY-MM-DD)
--clear-due                    Remove due date
--assignee <name>              Set assignee
--clear-assignee               Remove assignee
--title <title>                Change title

--log <message>                Append log entry
-m, --message <msg>            Custom message for status transition log
```

### CSV column mapping

```
id       -> task.id
title    -> task.title
status   -> task.status
deps     -> JSON.stringify(task.deps)
tags     -> JSON.stringify(task.tags)
priority -> task.priority || ''
due      -> task.due || ''
assignee -> task.assignee || ''
blocked  -> task.blocked || ''
canceled -> task.cancelReason || ''
parent   -> task.parent || ''
log      -> JSON.stringify(task.log)
```

### Import upsert logic

For each imported task:

- If task.id exists in file: update that task's fields. Preserve subtasks.
- If task.id doesn't exist: create new task with that ID. Attach to parent if found, else top-level + warning.
- After all tasks placed: reconcile subtask nesting and dep references.

---

## Sub-Tasks

### Sub-Task 1: Variadic existing commands

- **Status:** Pending
- **Objective:** Make 9 mutating CLI commands accept multiple task IDs. Convert block/cancel/log to option-based reason/message syntax.
- **Related Requirements:** R1, R2, R7
- **Dependencies and Preconditions:** None (CLI-only changes, uses existing core operations)
- **Files Modified:**
  - `packages/cli/src/commands/start.ts` — `<id>` → `<ids...>`, loop
  - `packages/cli/src/commands/done.ts` — `<id>` → `<ids...>`, loop
  - `packages/cli/src/commands/review.ts` — `<id>` → `<ids...>`, loop
  - `packages/cli/src/commands/unblock.ts` — `<id>` → `<ids...>`, loop
  - `packages/cli/src/commands/delete.ts` — `<id>` → `<ids...>`, loop
  - `packages/cli/src/commands/edit.ts` — `<id>` → `<ids...>`, loop
  - `packages/cli/src/commands/block.ts` — `<id> <reason>` → `<ids...>` + `--reason`
  - `packages/cli/src/commands/cancel.ts` — `<id> [reason]` → `<ids...>` + `--reason`
  - `packages/cli/src/commands/log.ts` — `<id> <message>` → `<ids...>` + `-m, --message`
- **Instructions:**
  1. For each of `start.ts`, `done.ts`, `review.ts`, `unblock.ts`:
     - Change `.command('<id>')` to `.command('<ids...>')`
     - Change action param `id: string` to `ids: string[]`
     - Wrap core call in `for (const id of ids) { ... }`
     - Update output to list all IDs: `out(\`Started ${ids.join(', ')}\`)`
  2. For `delete.ts` and `edit.ts`: same pattern as above
  3. For `block.ts`:
     - Change `.command('block <id> <reason>')` to `.command('block <ids...>')`
     - Add `.option('--reason <reason>', 'reason for blocking')`
     - Change action to `(filePath, ids: string[], opts: { reason?: string })`
     - Validate `opts.reason` is provided (block requires reason)
     - Loop over ids, call `coreBlockTask(file, id, opts.reason!)`
  4. For `cancel.ts`:
     - Change `.command('cancel <id> [reason]')` to `.command('cancel <ids...>')`
     - Add `.option('--reason <reason>', 'optional reason for cancellation')`
     - Loop over ids, pass `opts.reason`
  5. For `log.ts`:
     - Change `.command('log <id> <message>')` to `.command('log <ids...>')`
     - Change existing `.option('--date <date>')` to also have `-m, --message <msg>`
     - Loop over ids, call `addLogEntry(file, id, opts.message!, opts.date)`
     - Validate `opts.message` is provided
- **Acceptance Criteria:**
  - `tk start T1 T2 T3` marks all three as doing
  - `tk done T4 T5` marks both as done
  - `tk edit T1 T2 --tag-add backend` adds tag to both
  - `tk delete T1 T2 --force` deletes both
  - `tk block T1 --reason "waiting"` works (single ID, new syntax)
  - `tk block T1 T2 --reason "waiting"` blocks both
  - `tk cancel T1` cancels without reason
  - `tk cancel T1 T2 --reason "out of scope"` cancels both with reason
  - `tk log T1 --message "done"` logs to one task
  - `tk log T1 T2 --message "synced"` logs to both
  - Old syntax `tk block T1 "reason"` throws a Commander parse error (accepted breaking change)
- **Testing Suggestions:** Add to `packages/cli/src/commands/commands.test.ts`:
  - Variadic start/done/review/unblock tests
  - Variadic block with --reason
  - Variadic cancel with/without --reason
  - Variadic log with --message
  - Variadic edit with metadata flags
  - Variadic delete (force, keep-subtasks)
- **Done When:** All tests pass, `pnpm typecheck` passes

### Sub-Task 2: Core bulk function + CLI bulk command

- **Status:** Pending
- **Objective:** Implement `bulkUpdateTasks()` in `@tk/core` and register `tk bulk` CLI command.
- **Related Requirements:** R3, R7
- **Dependencies and Preconditions:** None (standalone, can parallel with Sub-Task 1)
- **New Files:**
  - `packages/core/src/bulk.ts` — `bulkUpdateTasks()` + `BulkUpdateOptions` interface
  - `packages/cli/src/commands/bulk.ts` — `tk bulk <ids...>` command
- **Files Modified:**
  - `packages/core/src/index.ts` — export `bulkUpdateTasks` and `BulkUpdateOptions`
  - `packages/cli/src/index.ts` — import and call `registerBulk`
- **Instructions:**
  1. Create `packages/core/src/bulk.ts`:
     - Define `BulkUpdateOptions` interface with fields: `ids`, `status`, `reason`, `message`, `title`, `addDeps`, `removeDeps`, `addTags`, `removeTags`, `priority`, `due`, `assignee`, `logMessage`, plus clear variants for priority/due/assignee
     - Implement `bulkUpdateTasks(file, opts)`: validate all IDs, validate at most one status flag, per task call status op then editTask then addLogEntry
     - Export from `packages/core/src/index.ts`
  2. Create `packages/cli/src/commands/bulk.ts`:
     - Command `.command('bulk <ids...>')`
     - All flags from the bulk flags table above
     - Validate conflicting status flags before calling core
     - Map CLI flags to `BulkUpdateOptions`, call `bulkUpdateTasks`, save, print results
  3. Register in `packages/cli/src/index.ts`
- **Acceptance Criteria:**
  - `tk bulk T1 T2 --start` starts both tasks
  - `tk bulk T1 --start --done` errors with clear message
  - `tk bulk T1 --start --tag-add backend --log "started"` applies all 3 changes
  - `tk bulk T2 T3 --block --block-reason "waiting"` blocks both with reason
  - `tk bulk T4 --cancel --cancel-reason "duplicate"` cancels with reason
  - `tk bulk T1 --priority high --due 2026-06-01` sets metadata
- **Testing Suggestions:** `packages/core/src/bulk.test.ts` + add to `commands.test.ts`
- **Done When:** All tests pass

### Sub-Task 3: Core export functions

- **Status:** Pending
- **Objective:** Implement `exportToCSV()` and `exportToJSON()` in `@tk/core`.
- **Related Requirements:** R4, R6, R7
- **Dependencies and Preconditions:** None (standalone)
- **New File:** `packages/core/src/export.ts`
- **Files Modified:** `packages/core/src/index.ts` — export new functions
- **Instructions:**
  1. Create `packages/core/src/export.ts`
  2. Implement RFC 4180 CSV escaping helper
  3. `exportToCSV(tasks: Task[]): string` — flatten tasks (including subtasks), produce header + rows
  4. `exportToJSON(tasks: Task[], title?: string): string` — `JSON.stringify(data, null, 2)`, wrap in `{title, tasks}` if title provided
  5. Add exports to index.ts
- **Acceptance Criteria:**
  - Valid CSV with all columns (id,title,status,deps,tags,priority,due,assignee,blocked,canceled,parent,log)
  - Subtasks as rows with parent ID
  - Pretty-printed JSON with TaskFile structure
  - CSV round-trips: export then import produces same task data
- **Testing Suggestions:** `packages/core/src/export.test.ts`
- **Done When:** All tests pass

### Sub-Task 4: Core import functions + CreateTaskOptions.id

- **Status:** Pending
- **Objective:** Implement `importFromCSV()`, `importFromJSON()`, and `mergeTasks()` in `@tk/core`. Add optional `id` to `CreateTaskOptions`.
- **Related Requirements:** R5, R6, R7
- **Dependencies and Preconditions:** Sub-Task 3 (export defines the format import parses)
- **New File:** `packages/core/src/import.ts`
- **Files Modified:**
  - `packages/core/src/operations.ts` — add `id?: string` to `CreateTaskOptions`
  - `packages/core/src/index.ts` — export new functions
- **Instructions:**
  1. Add `id?: string` to `CreateTaskOptions` in `operations.ts`. In `createTask`, if `id` is provided, validate it's unique then use it instead of auto-generated.
  2. Create `packages/core/src/import.ts`:
     - `importFromCSV(content: string): Task[]` — RFC 4180 parser with JSON-in-cell support
     - `importFromJSON(content: string): { title?: string, tasks: Task[] }` — accept both TaskFile and flat array shapes
     - `mergeTasks(file, importedTasks, opts?)` — upsert by ID, handle parent attachment, reconcile deps, emit warnings
  3. Add exports to index.ts
- **Acceptance Criteria:**
  - CSV parse with JSON-in-cell works
  - JSON import accepts both shapes
  - `createTask(file, 'title', { id: 'T5' })` works and rejects duplicates
  - mergeTasks creates new and updates existing by ID
  - Warnings on missing parent references
- **Testing Suggestions:** `packages/core/src/import.test.ts`
- **Done When:** All tests pass

### Sub-Task 5: CLI export and import commands

- **Status:** Pending
- **Objective:** Register `tk export` and `tk import` CLI commands.
- **Related Requirements:** R4, R5
- **Dependencies and Preconditions:** Sub-Tasks 3, 4 (core functions must exist)
- **New Files:**
  - `packages/cli/src/commands/export.ts`
  - `packages/cli/src/commands/import.ts`
- **Files Modified:** `packages/cli/src/index.ts` — register both commands
- **Instructions:**
  1. Create `packages/cli/src/commands/export.ts`:
     - Command `.command('export')`
     - Flags: `--format <csv|json>` (default json), `--output <file>`, and all list filters (`--status`, `--tag`, `--priority`, `--assignee`, `--due-before`, `--due-after`)
     - Load file, flatten tasks, apply filters, call exportToCSV/exportToJSON, write to stdout or file
  2. Create `packages/cli/src/commands/import.ts`:
     - Command `.command('import <file>')`
     - Flags: `--format <csv|json>` (auto-detect from extension), `--dry-run`, `--replace`
     - Read file, detect format, parse via importFromCSV/importFromJSON, call mergeTasks, save (unless dry-run)
     - Print summary: "Imported N tasks (X new, Y updated). W warnings."
  3. Register in `packages/cli/src/index.ts`
- **Acceptance Criteria:**
  - `tk export --format csv` outputs valid CSV to stdout
  - `tk export --format json --output out.json` writes file
  - `tk export --status doing` filters correctly
  - `tk import tasks.csv` upserts and prints summary
  - `tk import tasks.json --dry-run` previews without saving
  - `tk import tasks.csv --replace` clears file first
- **Testing Suggestions:** Add to `commands.test.ts`
- **Done When:** All tests pass

### Sub-Task 6: Integration testing and validation

- **Status:** Pending
- **Objective:** Run full test suite, verify no regressions, smoke test end-to-end.
- **Related Requirements:** R8
- **Dependencies and Preconditions:** Sub-Tasks 1-5 complete
- **Instructions:**
  1. Run `pnpm test` and fix any failures (watch for broken tests from block/cancel/log syntax changes)
  2. Run `pnpm typecheck` and fix any type errors
  3. Update any existing tests that use the old block/cancel/log syntax
  4. Manual smoke test: create sample `.tk` file, test variadic start, bulk combo, export CSV, import CSV, verify round-trip
  5. Edge cases: variadic with one non-existent ID (error), bulk with conflicting flags, import with circular parent refs
- **Acceptance Criteria:**
  - All test suites pass (core + CLI, existing + new)
  - `pnpm typecheck` passes
  - Manual round-trip smoke test succeeds
- **Done When:** All checks pass, no regressions

---

## Final Integration & Verification

- **System-Wide Test:** `pnpm test && pnpm typecheck`
- **Completion Checklist:**
  - [ ] 9 variadic command updates (start, done, review, unblock, delete, edit, block, cancel, log)
  - [ ] `packages/core/src/bulk.ts` with `bulkUpdateTasks()`
  - [ ] `packages/cli/src/commands/bulk.ts` with `tk bulk`
  - [ ] `packages/core/src/export.ts` with `exportToCSV()`, `exportToJSON()`
  - [ ] `packages/core/src/import.ts` with `importFromCSV()`, `importFromJSON()`, `mergeTasks()`
  - [ ] `packages/core/src/operations.ts` supports optional `id` in `CreateTaskOptions`
  - [ ] `packages/cli/src/commands/export.ts` with `tk export`
  - [ ] `packages/cli/src/commands/import.ts` with `tk import`
  - [ ] `packages/core/src/index.ts` exports all new functions and types
  - [ ] `packages/cli/src/index.ts` registers `bulk`, `export`, `import`
  - [ ] All test files pass (new: bulk.test.ts, export.test.ts, import.test.ts + updated commands.test.ts)
  - [ ] `pnpm typecheck` passes
  - [ ] Existing tests updated for block/cancel/log syntax changes
  - [ ] No other regressions

## Open Questions

- [ ] Should `tk add` also become variadic? (`tk add "Task 1" "Task 2"` creates two tasks with same options) — Deferred, low priority.
- [ ] Should `tk bulk` support `--interactive` mode opening $EDITOR? — Deferred, v2.
- [ ] Should export support `--search` filter flag? — Deferred, add later.
