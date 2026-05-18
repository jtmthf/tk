---
name: tk
description: Text-based task tracker for humans and agents. Use `tk <cmd>` to manage a `.tk` file. All commands operate on `tasks.tk` in cwd (override with `--file` or `TK_FILE`). Hands-free task tracking — mutate tasks, subtasks, dependencies, tags, and logs from the terminal. Use whenever tracking work items, managing a local task list, or when the user mentions tasks, todos, the tk format, or `.tk` files.
license: MIT
compatibility: Requires the `tk` CLI binary from the tk project. Install globally with `npm install -g tk`, or run via `npm link` in development.
metadata:
  version: '0.1.0'
  project: tk
  repository: https://github.com/anomalyco/tk
---

# tk — Text-based Task Tracker

A `.tk` file is a plain-text task list. Think Jira/Linear minus the UI: human-readable, markdown-inspired, and agent-friendly.

## Quick Start

```bash
# Install globally:
npm install -g tk

# Run any command:
tk <command>

# Override the file:
tk list --file /path/to/project.tk
# or: TK_FILE=/path/to/project.tk tk list
```

All commands read the file, do one thing, and save or print. No daemons, no server, no config. Just the `.tk` file.

## The File Format

A `.tk` file has a project title, a `## Tasks` section, and a `## Legend` footer:

```
# My Project

## Tasks

- [ ] **T1** — Add login page
  - tags: frontend, auth

- [>] **T2** — Wire up auth API
  - deps: T1
  - tags: backend, auth
  - log:
    - 2026-05-17 — started

- [!] **T3** — Deploy to prod
  - deps: T2
  - blocked: waiting on staging sign-off

## Legend
[ ] todo · [>] doing · [x] done · [!] blocked · [-] cancelled · [?] needs review
```

### Status Markers

| Marker | Status       | Meaning          |
| ------ | ------------ | ---------------- |
| `[ ]`  | todo         | Not yet started  |
| `[>]`  | doing        | In progress      |
| `[x]`  | done         | Completed        |
| `[!]`  | blocked      | Cannot proceed   |
| `[-]`  | cancelled    | No longer needed |
| `[?]`  | needs-review | Awaiting review  |

### Task Properties

Each task has an opaque string ID (T1, T2, …), a title, and optional metadata lines indented 2 spaces under the task:

- `deps: <ids>` — comma-separated IDs this task depends on
- `tags: <tags>` — comma-separated tags
- `blocked: <reason>` — reason for blocked status
- `cancelReason: <reason>` — reason for cancellation
- `log:` — opens a log block; each entry is `- YYYY-MM-DD — message` indented 2 more spaces

### Subtasks

Nest tasks by indenting 2 additional spaces under the parent. Subtasks support the same metadata as top-level tasks.

```
- [ ] **T4** — Set up CI
  - [x] **T5** — Add build step
  - [ ] **T6** — Add test step
    - deps: T5
```

## Thinking in tk

### Read-First, Write-Safely

Read commands only need `load()`. Write commands `load()` + `save()`. Every write command is atomic: it reads the file, mutates in-memory, serializes back. No partial writes.

### Status Changes

Status transitions that append a log entry:

- `start` → logs `started`
- `done` → logs `done`

Status transitions that do NOT log:

- `block`, `unblock`, `review`, `cancel`

### ID Generation

`add` scans all existing IDs for the highest numeric suffix (`^T(\d+)$`), increments, and returns `T<n+1>`. If no numeric IDs exist, it returns `T1`.

### Dependency Resolution

`unresolvedDeps()` returns IDs in `deps` where the target task doesn't exist OR its status is not `done`. The `next` command uses this to find actionable tasks (no unresolved deps).

### Execution Planning (`tk plan`)

`tk plan` computes the optimal execution order using dependency graph analysis:

- **Waves (parallel execution)**: tasks are grouped by dependency depth. All tasks in wave N can be started in parallel once waves 0..N-1 are complete. This is computed via Kahn's topological sort algorithm.
- **Critical path**: the longest sequential chain of non-done tasks through the DAG. This is the bottleneck — it determines the minimum time to complete the project. Computed via dynamic programming on the topological order.
- **Cycle detection**: `tk plan` automatically detects circular dependencies before attempting to compute a plan. If cycles exist, it reports them and stops. DFS with color marking is used to extract the actual cycle path.
- **Subgraph mode**: `tk plan <id>` scopes to a single task and its transitive dependencies — "what must I do before T5, and in what order?"
- **Output formats**: text (default), `--json` (structured data), `--dot` (Graphviz), `--mermaid` (Mermaid diagram for GitHub/Notion/GitLab)

Use `tk plan` when the user wants to understand:

- What order tasks should be done in
- What can be done in parallel
- What's the bottleneck / critical path
- Whether their dependency graph has cycles
- How to visualize dependencies

### Search Scope

`search` matches case-insensitively on task `title` and log entry `message` fields. It does NOT search IDs, tags, or dep lists.

## Command Reference

Each command is documented in full in [references/COMMANDS.md](references/COMMANDS.md). Below is a quick index of every command with its one-line purpose and signature. Read the reference for detailed args, options, JSON output shapes, and edge cases.

### Read Commands

| Command                                     | Purpose                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------ |
| `tk list [--status] [--tag] [--json]`       | List all tasks (flattened), optionally filtered                          |
| `tk show <id> [--json]`                     | Show full details of a task                                              |
| `tk next [--json]`                          | Find the next actionable task                                            |
| `tk tree [id]`                              | Render the task hierarchy as an indented tree                            |
| `tk deps <id> [--json]`                     | Show what a task depends on and what depends on it                       |
| `tk search <query> [--json]`                | Full-text search across titles and log messages                          |
| `tk plan [id] [--json] [--dot] [--mermaid]` | Compute optimal execution plan (waves + critical path + cycle detection) |

### Write Commands

| Command                                       | Purpose                               |
| --------------------------------------------- | ------------------------------------- |
| `tk add <title> [--parent] [--deps] [--tags]` | Create a new task                     |
| `tk start <id>`                               | Mark a task as doing                  |
| `tk done <id>`                                | Mark a task as done                   |
| `tk block <id> <reason>`                      | Block a task with a reason            |
| `tk unblock <id>`                             | Unblock a task (resets to todo)       |
| `tk review <id>`                              | Mark a task as needs-review           |
| `tk cancel <id> [reason]`                     | Cancel a task with an optional reason |
| `tk edit <id> [--title] [--deps] [--tags]`    | Modify task fields                    |
| `tk log <id> <message> [--date]`              | Append a dated log entry              |

### JSON Output

All read commands (except `tree`) support `--json`. When passed, the command outputs `JSON.stringify()` of the task(s) instead of formatted text. This makes tk scriptable and agent-friendly.
