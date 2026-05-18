# tk — Text-based Task Tracker

A plain-text task tracker for humans and agents. One file, human-readable, markdown-inspired — no database, no cloud, no build step.

```
# My Project

## Tasks

- [x] **T1** — Set up repository
  - log:
    - 2026-05-08 — completed

- [>] **T2** — Build auth module
  - deps: T1
  - tags: backend, auth
  - priority: high
  - log:
    - 2026-05-09 — started

- [ ] **T3** — Write API docs
  - deps: T2
  - due: 2026-05-20

- [!] **T4** — Deploy to staging
  - deps: T3
  - blocked: waiting on CI credentials
```

## Installation

Requires **Node.js 24+**.

```bash
git clone <repo>
cd tk
npm link        # registers `tk` globally
```

## Quick Start

```bash
tk init                          # create tasks.tk in the current directory
tk add "Set up CI pipeline"      # T1
tk add "Write tests" --deps T1   # T2 depends on T1
tk start T1 T2                   # mark T1 and T2 as in progress
tk bulk T1 T2 --tag-add sprint --log "picked up"
                                 # add tags and log to multiple tasks
tk done T1                       # mark T1 as done
tk next                          # show the next actionable task
tk list --status doing           # list all in-progress tasks
tk tree                          # view the full task hierarchy
```

## The `.tk` File Format

Tasks are stored in a single plain-text file (default: `tasks.tk`). The format is intentionally simple — readable in any editor, diff-friendly in Git, and editable by hand or by agents.

### Status Markers

| Marker | Status       |
| ------ | ------------ |
| `[ ]`  | todo         |
| `[>]`  | doing        |
| `[x]`  | done         |
| `[!]`  | blocked      |
| `[-]`  | cancelled    |
| `[?]`  | needs-review |

### Task Structure

```
- [>] **T2** — Build auth module
  - deps: T1
  - tags: backend, auth
  - priority: high
  - due: 2026-05-15
  - assignee: alice
  - blocked: waiting for API keys
  - log:
    - 2026-05-08 — started [doing]
    - 2026-05-09 — blocked: waiting for API keys [blocked]
  - [ ] **T5** — Implement login endpoint
  - [ ] **T6** — Add rate limiting
```

### Supported Metadata

| Field          | Description                               |
| -------------- | ----------------------------------------- |
| `deps`         | Comma-separated dependency IDs            |
| `tags`         | Comma-separated tags                      |
| `priority`     | `high`, `medium`, or `low`                |
| `due`          | Due date in `YYYY-MM-DD` format           |
| `assignee`     | Person assigned to the task               |
| `blocked`      | Reason for block (auto-set by `tk block`) |
| `cancelReason` | Reason for cancellation                   |
| `log`          | Dated event log with optional status      |

## CLI Reference

### Read Commands

| Command             | Description                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `tk list`           | List all tasks. Supports `--status`, `--tag`, `--priority`, `--assignee`, `--due-before`, `--due-after`, `--sort`, `--json`                     |
| `tk show <id>`      | Show full details for a task. `--json` for machine-readable output                                                                              |
| `tk tree [id]`      | Render the task hierarchy. Omit `id` for the full tree                                                                                          |
| `tk next`           | Show the next actionable task (todo with no unmet dependencies)                                                                                 |
| `tk deps <id>`      | Show what blocks this task and what it blocks                                                                                                   |
| `tk search <query>` | Search task titles and log messages                                                                                                             |
| `tk plan [id]`      | Compute optimal execution plan: parallel waves + critical path + cycle detection. `--json`, `--dot`, `--mermaid` for alternative output formats |

### Write Commands

| Command                                                         | Description                                                                                                                                                                                                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tk init [--force]`                                             | Create a new `tasks.tk` file                                                                                                                                                                                                                      |
| `tk add <title>`                                                | Add a new task. `--parent <id>`, `--deps <ids>`, `--tags <tags>`                                                                                                                                                                                  |
| `tk start <ids...> [-m <msg>]`                                  | Mark one or more tasks as doing                                                                                                                                                                                                                   |
| `tk done <ids...> [-m <msg>]`                                   | Mark one or more tasks as done                                                                                                                                                                                                                    |
| `tk block <ids...> --reason <reason>`                           | Mark one or more tasks as blocked                                                                                                                                                                                                                 |
| `tk unblock <ids...> [-m <msg>]`                                | Clear block and restore previous status                                                                                                                                                                                                           |
| `tk review <ids...> [-m <msg>]`                                 | Mark one or more tasks as needs-review                                                                                                                                                                                                            |
| `tk cancel <ids...> [--reason <reason>]`                        | Cancel one or more tasks                                                                                                                                                                                                                          |
| `tk delete <ids...> [--keep-subtasks] [--force]`                | Delete tasks. `--force` ignores dependent tasks                                                                                                                                                                                                   |
| `tk edit <ids...>`                                              | Edit metadata for multiple tasks: `--title`, `--deps`, `--tags`, `--add-deps`, `--remove-deps`, `--add-tags`, `--remove-tags`, `--priority`, `--clear-priority`, `--due`, `--clear-due`, `--assignee`, `--clear-assignee`                         |
| `tk log <ids...> -m <message> [--date <YYYY-MM-DD>]`            | Append a log entry to one or more tasks                                                                                                                                                                                                           |
| `tk bulk <ids...>`                                              | Apply combined changes: `--start`, `--done`, `--block`, `--block-reason`, `--unblock`, `--cancel`, `--cancel-reason`, `--review`, `--tag-add`, `--tag-rm`, `--dep-add`, `--dep-rm`, `--priority`, `--due`, `--assignee`, `--title`, `--log`, `-m` |
| `tk export [--format csv\|json] [--output <file>]`              | Export tasks. Supports all `list` filters                                                                                                                                                                                                         |
| `tk import <file> [--format csv\|json] [--dry-run] [--replace]` | Import tasks from CSV or JSON. Upserts by ID                                                                                                                                                                                                      |

### Global Options

| Option          | Description                                             |
| --------------- | ------------------------------------------------------- |
| `--file <path>` | Use a specific `.tk` file (overrides `TK_FILE` env var) |
| `--json`        | Output as JSON (where supported)                        |

### Environment Variables

| Variable   | Description                                                                |
| ---------- | -------------------------------------------------------------------------- |
| `TK_FILE`  | Default path to the task file                                              |
| `TK_TODAY` | Override the current date for log entries (useful for testing/backfilling) |

## Examples

### Managing Dependencies

```bash
tk add "Design database schema"           # T1
tk add "Write migrations" --deps T1       # T2
tk add "Seed test data" --deps T2         # T3
tk done T1
tk next                                   # T2 (T1 is now done)
tk deps T3                                # shows T3 → T2 → T1 chain
```

### Subtasks

```bash
tk add "Build user system"                # T4
tk add "Login page" --parent T4           # T5
tk add "Password reset" --parent T4       # T6
tk tree T4                                # shows T4 with T5 and T6 nested
```

### Filtering and Sorting

```bash
tk list --tag backend --status todo
tk list --priority high --sort due
tk list --assignee alice --status doing
```

### Editing Tasks

```bash
tk edit T2 --title "Write DB migrations"
tk edit T2 --add-tags urgent --priority high
tk edit T2 --remove-deps T1 --add-deps T4
```

### Bulk Operations

```bash
# Start multiple tasks at once
tk start T1 T2 T3

# Block multiple tasks with the same reason
tk block T4 T5 --reason "waiting on API review"

# Combined update: start + tag + log in one command
tk bulk T1 T2 --start --tag-add sprint --log "picked up"

# Update metadata on multiple tasks
tk bulk T1 T2 T3 --priority high --due 2026-06-01
```

### Import / Export

```bash
# Export all tasks as CSV or JSON
tk export --format csv --output tasks.csv
tk export --format json --output tasks.json

# Export only in-progress tasks
tk export --status doing --format json

# Import tasks from a file (upserts by ID, leaves others untouched)
tk import tasks.csv
tk import tasks.json --dry-run   # preview without saving
tk import tasks.csv --replace     # clear existing tasks first
```

### Execution Planning

```bash
tk plan                                    # show full project plan
tk plan T3                                 # plan to reach T3 specifically
tk plan --json                             # structured JSON output
tk plan --dot                              # Graphviz DOT for rendering
tk plan --mermaid                          # Mermaid diagram for GitHub/Notion
```

The plan shows tasks grouped into parallel execution waves and highlights the critical path — the longest sequential dependency chain, which is your project's bottleneck. It also detects circular dependencies.

## Why tk?

- **Plain text** — your tasks live in a file you can read, edit, and version-control
- **No build step** — runs directly as TypeScript with Node 24+
- **Agent-friendly** — structured format that LLMs can parse and generate
- **Dependency-aware** — `tk next` surfaces only actionable work; `tk plan` computes the optimal execution order with cycle detection
- **Event log** — every status change is recorded with a timestamp
- **Subtasks** — hierarchical organization without complexity

## Development

```bash
npm run typecheck    # TypeScript type checking
npm test             # Run the test suite
```

## License

MIT
