# tk — Text-based Task Tracker

A `.tk` file is a plain-text task format for humans and agents. Think of it as Jira/Linear without a UI: one file, human-readable, markdown-inspired.

## Running the CLI

```bash
npm link                        # registers `tk` globally (one time)
tk <command>                    # run any command
npm run typecheck               # type-check without emit
npm test                        # run tests (node --test)
```

The `tk` binary is exposed from the TypeScript source directly. Node 24+ runs `.ts` files natively — no build step.

## File format

Default file: `tasks.tk` in cwd. Override: `--file <path>` or `TK_FILE` env var. The internal env key `_TK_FILE` is set by the `preAction` hook in `src/index.ts` so every command can read it without extra plumbing.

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
|------|-------------|
| ` `  | todo        |
| `>`  | doing       |
| `x`  | done        |
| `!`  | blocked     |
| `-`  | cancelled   |
| `?`  | needs-review|

## Source layout

```
src/
  index.ts          CLI entry — registers all commands, sets _TK_FILE in preAction hook
  types.ts          All shared types (Task, TaskFile, LogEntry, TaskStatus, …)
  config.ts         resolveFilePath() — TK_FILE env var / --file flag / default
  parser.ts         parse(content) → TaskFile  |  serialize(file) → string  [stub]
  store.ts          load/save, flatten, findById, unresolvedDeps  [load/save stub until parser done]
  commands/
    list.ts         tk list [--status] [--tag] [--json]
    show.ts         tk show <id> [--json]
    next.ts         tk next [--json]
    tree.ts         tk tree [id]
    deps.ts         tk deps <id> [--json]
    add.ts          tk add <title> [--parent] [--deps] [--tags]
    start.ts        tk start <id>
    done.ts         tk done <id>
    block.ts        tk block <id> <reason>
    unblock.ts      tk unblock <id>
    review.ts       tk review <id>
    cancel.ts       tk cancel <id> [reason]
    edit.ts         tk edit <id> [--title] [--deps] [--tags]
    log.ts          tk log <id> <message> [--date]
    search.ts       tk search <query> [--json]
```

## Implementation order

1. **`src/parser.ts`** — `parse()` and `serialize()`. This is the foundation everything else depends on. Write a round-trip test alongside it.
2. **`src/store.ts`** — `load()` and `save()` already call parse/serialize; just verify once parser is done.
3. **Read commands** — `list`, `show`, `tree`, `next`, `deps`, `search`. These only need `load()`.
4. **Write commands** — `add`, `start`, `done`, `block`, `unblock`, `review`, `cancel`, `edit`, `log`. These need `load()` + `save()`.

## ID assignment

The format uses opaque string IDs (T1, T2, …). The `add` command is responsible for generating the next ID. Strategy TBD — simplest is scanning the flat task list for the highest numeric suffix and incrementing.

## Future components (not started)

- **SKILL.md** — teaches agents the CLI surface
- **TUI** — terminal UI (e.g., Ink or blessed)
- **Web UI** — browser interface
- **Server** — HTTP API over the file
- **MCP** — Model Context Protocol integration
