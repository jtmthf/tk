# tk — Text-based Task Tracker

A `.tk` file is a plain-text task format for humans and agents. Think of it as Jira/Linear without a UI: one file, human-readable, markdown-inspired.

## Running the CLI

```bash
pnpm install                      # install workspace dependencies
cd packages/cli && npm link     # registers `tk` globally (one time)
tk <command>                      # run any command
pnpm typecheck                    # type-check without emit (turbo across packages)
pnpm test                         # run tests (turbo across packages)
```

The `tk` binary is exposed from the TypeScript source directly. Node 24+ runs `.ts` files natively — no build step.

## File format

Default file: `tasks.tk` in cwd. Override: `--file <path>` or `TK_FILE` env var. The internal env key `_TK_FILE` is set by the `preAction` hook in `packages/cli/src/index.ts` so every command can read it without extra plumbing.

```
# Project Title

## Tasks

- [x] **T1** — Done task
  - log:
    - 2026-05-08 — completed

- [>] **T2** — In-progress task
  - deps: T1
  - tags: backend, auth
  - log:
    - 2026-05-08 — started
  - [x] **T6** — A subtask (indented 2 more spaces)
  - [ ] **T7** — Another subtask
    - deps: T6

- [!] **T3** — Blocked task
  - deps: T2
  - blocked: waiting on infra team

## Legend
[ ] todo · [>] doing · [x] done · [!] blocked · [-] cancelled · [?] needs review
```

### Status markers

| Char | Status       |
| ---- | ------------ |
| ` `  | todo         |
| `>`  | doing        |
| `x`  | done         |
| `!`  | blocked      |
| `-`  | cancelled    |
| `?`  | needs-review |

## Monorepo layout

```
packages/
  core/
    src/
      index.ts        Barrel export — all SDK types, parser, store, graph, operations
      types.ts        All shared types (Task, TaskFile, LogEntry, TaskStatus, …)
      errors.ts       TaskNotFoundError, ParseError
      parser.ts       parse(content) → TaskFile  |  serialize(file) → string
      store.ts        load/save, flatten, findById, requireTask, findDependents, …
      graph.ts        buildGraph, transitiveDeps, computePlan, toDOT, toMermaid
      fuzzy.ts        findSimilarIds, levenshteinDistance
      utils.ts        today, csvList, dedup, nextId, inferPreviousStatus
      bulk.ts         bulkUpdateTasks — apply status + metadata changes to multiple tasks
      export.ts       exportToCSV, exportToJSON — serialize tasks to CSV or JSON
      import.ts       importFromCSV, importFromJSON, mergeTasks — parse and upsert tasks
      operations.ts   createTask, startTask, editTask, deleteTask, filterTasks, …
  cli/
    src/
      index.ts        CLI entry — registers all commands, sets _TK_FILE in preAction hook
      config.ts       resolveFilePath() — TK_FILE env var / --file flag / default
      ui.ts           Error formatting, withErrorHandler wrapper
      commands/
        add.ts        tk add <title> [--parent] [--deps] [--tags]
        start.ts      tk start <ids...> [-m <msg>]
        done.ts       tk done <ids...> [-m <msg>]
        block.ts      tk block <ids...> --reason <reason>
        unblock.ts    tk unblock <ids...> [-m <msg>]
        review.ts     tk review <ids...> [-m <msg>]
        cancel.ts     tk cancel <ids...> [--reason <reason>]
        delete.ts     tk delete <ids...> [--keep-subtasks] [--force]
        edit.ts       tk edit <ids...> [--title] [--deps] [--tags] [--add-deps] [--remove-deps] [--add-tags] [--remove-tags] [--priority] [--clear-priority] [--due] [--clear-due] [--assignee] [--clear-assignee]
        log.ts        tk log <ids...> -m <message> [--date]
        bulk.ts       tk bulk <ids...> [--start] [--done] [--block] [--block-reason] [--unblock] [--cancel] [--cancel-reason] [--review] [--tag-add] [--tag-rm] [--dep-add] [--dep-rm] [--priority] [--due] [--assignee] [--title] [--log] [-m]
        export.ts     tk export [--format csv|json] [--output <file>] [--status] [--tag] [--priority] [--assignee] [--due-before] [--due-after]
        import.ts     tk import <file> [--format csv|json] [--dry-run] [--replace]
        list.ts       tk list [--status] [--tag] [--json]
        show.ts       tk show <id> [--json]
        next.ts       tk next [--json]
        tree.ts       tk tree [id]
        deps.ts       tk deps <id> [--json]
        plan.ts       tk plan [id] [--json] [--dot] [--mermaid]
        search.ts     tk search <query> [--json]
        init.ts       tk init [--force]
```

## Package boundaries

- **`@tk/core`** — zero CLI dependencies. Exports the full task management SDK (types, parser, store, graph, operations, utilities). Future consumers (REST API, UI, MCP) import from here.
- **`tk` (CLI)** — thin wrapper around `@tk/core`. Each command loads the file, calls an operation from `@tk/core`, saves the file, and formats output.

## ID assignment

The format uses opaque string IDs (T1, T2, …). The `createTask` operation in `@tk/core` generates the next ID by scanning the flat task list for the highest numeric suffix and incrementing.

## Future components

- **TUI** — terminal UI (e.g., Ink or blessed), consumes `@tk/core`
- **Web UI** — browser interface, consumes `@tk/core`
- **Server** — HTTP API over the file, consumes `@tk/core`
- **MCP** — Model Context Protocol integration, consumes `@tk/core`
