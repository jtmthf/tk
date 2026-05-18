# Command Reference

Every command follows the same pattern: load the `.tk` file, operate on it, and either print output or save. Commands print errors to stderr and exit with code 1 on failure.

## Date Resolution

Commands that append log entries (`start`, `done`, `log`) use this date resolution order:

1. `TK_TODAY` env var (for test determinism)
2. `new Date().toISOString().split('T')[0]` (actual today)

---

## Read Commands

### `tasks list`

```
tasks list [--status <status>] [--tag <tag>] [--json]
```

Flattens all tasks (including subtasks at any depth) and prints one per line.

**Options:**

- `--status` — filter to one of: `todo`, `doing`, `done`, `blocked`, `cancelled`, `needs-review`
- `--tag` — exact tag match
- `--json` — output as JSON array

**Text output:** `[<marker>] <ID> — <title>` per matching task, or `"No tasks found."` if none match.

**JSON output:** Flat array of full Task objects.

```json
[
  {
    "id": "T1",
    "title": "...",
    "status": "doing",
    "deps": [],
    "tags": [],
    "log": [],
    "subtasks": []
  }
]
```

**Examples:**

```bash
tasks list                                    # all tasks
tasks list --status todo                      # only todo tasks
tasks list --tag backend                      # tasks tagged "backend"
tasks list --status doing --tag backend       # combine filters
tasks list --json                             # machine-readable
```

---

### `tasks show`

```
tasks show <id> [--json]
```

Shows full details of a single task by ID. Throws `Task not found: <id>` if the ID doesn't exist.

**Text output:** Multi-line with all populated fields:

```
[>] T2 — In-progress task
  status: doing
  parent: T1
  deps: T1
  tags: backend, auth
  blocked: waiting on infra
  cancelReason: no longer needed
  log:
    2026-05-17 — started
  subtasks:
    [x] T6 — A subtask
    [ ] T7 — Another subtask
```

Only fields with values are shown. Empty `deps`, `tags`, `log`, and `subtasks` are omitted. `parent` is only shown if the task is a subtask.

**JSON output:** The full Task object.

```json
{
  "id": "T2",
  "title": "...",
  "status": "doing",
  "deps": ["T1"],
  "tags": ["backend"],
  "log": [{ "date": "2026-05-17", "message": "started" }],
  "subtasks": [],
  "parent": "T1",
  "blocked": "...",
  "cancelReason": "..."
}
```

---

### `tasks next`

```
tasks next [--json]
```

Finds the most important actionable task. A task is actionable if:

- Its status is `todo` or `doing`
- All its dependencies are `done` (none are unresolved)

Priority: returns the first task with status `doing`, then the first with status `todo`. Returns `"No actionable tasks."` / `null` if nothing qualifies.

**Text output:** `[<marker>] <ID> — <title>` or `"No actionable tasks."`

**JSON output:** The full Task object, or `null`.

```json
{"id":"T2","title":"...","status":"doing",...}
```

---

### `tasks tree`

```
tasks tree [id]
```

Renders the task hierarchy as an indented tree. No `--json` option.

If `id` is provided, renders only the subtree rooted at that task. If omitted, renders all root tasks.

**Output:**

```
[ ] T1 — Add login page
  [>] T2 — Wire up auth API
    [ ] T6 — Add tests
  [!] T3 — Deploy
[ ] T4 — Set up CI
  [x] T5 — Add build step
```

---

### `tasks deps`

```
tasks deps <id> [--json]
```

Shows both "depends on" and "required by" relationships for a task.

**Text output:**

```
T2 — In-progress task

  depends on:
    [x] T1 — Done task
  required by:
    [!] T3 — Blocked task
```

Shows `(none)` if a list is empty.

**JSON output:**

```json
{
  "task": {"id":"T2",...},
  "deps": [{"id":"T1",...}],
  "requiredBy": [{"id":"T3",...}]
}
```

---

### `tasks search`

```
tasks search <query> [--json]
```

Case-insensitive full-text search across task titles and log entry messages. Does NOT search IDs, tags, or dep lists. Accepts arbitrary text; queries with spaces must be quoted.

**Text output:** `[<marker>] <ID> — <title>` per match, or `"No matches."`

**JSON output:** Flat array of matching Task objects.

**Examples:**

```bash
tasks search auth                # matches titles and log messages containing "auth"
tasks search "login page"        # multi-word query
tasks search failed --json       # JSON output
```

---

---

### `tasks plan`

```
tasks plan [id] [--json] [--dot] [--mermaid]
```

Computes the optimal execution plan for the project or a specific task. Analyzes the dependency graph to produce:

- **Waves** — parallel execution layers. Tasks in wave N can all be started once waves 0..N-1 are complete. Computed via Kahn's topological sort.
- **Critical path** — the longest sequential chain of non-done tasks. This is the project bottleneck — it determines minimum completion time. Computed via dynamic programming on the topological order.
- **Cycle detection** — if the dependency graph contains a circular reference, the plan cannot be computed and the cycle is reported instead.

**Options:**

- `id` — optional. When provided, scopes the plan to the target task and all its transitive dependencies ("what must I do before T5?").
- `--json` — output structured JSON with `waves`, `criticalPath`, `hasCycles`, `cycles`, `warnings`, and `totalTasks`.
- `--dot` — output a Graphviz DOT digraph. Critical path edges are highlighted in red. Useful for `dot -Tsvg > graph.svg`.
- `--mermaid` — output a Mermaid `graph TD` diagram. Can be pasted into GitHub, GitLab, or Notion for native rendering.

**Text output:**

```
## Execution Plan — <project title>

  Critical path: T1 → T3 → T5   (3 tasks)

  ── Wave 0 (ready now) ──────────────────────────────────────
  [ ] T1 — Design API
  [>] T2 — Set up CI

  ── Wave 1 ──────────────────────────────────────────────────
  [ ] T3 — Implement auth               deps: T1
```

**Cycle output:**

```
## Execution Plan — <project title>

  ⚠ Cannot compute plan — circular dependencies detected

  Cycle: T1 → T2 → T1
```

**Examples:**

```bash
tasks plan                                    # full project plan
tasks plan T5                                 # plan to reach T5
tasks plan --json                             # structured JSON
tasks plan --dot                              # Graphviz DOT
tasks plan --mermaid                          # Mermaid diagram
```

---

## Write Commands

### `tasks add`

```
tasks add <title> [--parent <id>] [--deps <ids>] [--tags <tags>]
```

Creates a new task with status `todo`. Auto-generates the next ID by scanning existing tasks for the highest numeric suffix in `^T(\d+)$` and incrementing. Starts at `T1` if no numeric IDs exist.

**Options:**

- `--parent <id>` — make this task a subtask of the given parent. Throws if parent not found.
- `--deps <ids>` — comma-separated dependency IDs
- `--tags <tags>` — comma-separated tags

**Output:** `"Added <ID> — <title>"`

**Examples:**

```bash
tasks add "Add login page"                                       # root task
tasks add "Add tests" --parent T1                                # subtask
tasks add "Wire up API" --deps T1,T2 --tags backend,auth         # with deps and tags
```

---

### `tasks start`

```
tasks start <id>
```

Sets the task status to `doing` and appends a `started` log entry with today's date. Throws `Task not found: <id>` if the ID doesn't exist.

**Output:** `"Started <ID>"`

---

### `tasks done`

```
tasks done <id>
```

Sets the task status to `done` and appends a `done` log entry with today's date. Throws `Task not found: <id>` if the ID doesn't exist.

**Output:** `"Done <ID>"`

---

### `tasks block`

```
tasks block <id> <reason>
```

Sets the task status to `blocked` and stores the reason string. Both args are required.

**Output:** `"Blocked <ID>: <reason>"`

**Example:**

```bash
tasks block T3 "waiting on infra team"
```

---

### `tasks unblock`

```
tasks unblock <id>
```

Resets the task status to `todo` and removes the block reason. Note: does NOT restore the previous status (e.g., if the task was `doing` before `block`, it will be `todo` after unblock).

**Output:** `"Unblocked <ID>"`

---

### `tasks review`

```
tasks review <id>
```

Sets the task status to `needs-review`. Does NOT append a log entry.

**Output:** `"Marked <ID> for review"`

---

### `tasks cancel`

```
tasks cancel <id> [reason]
```

Sets the task status to `cancelled`. If `reason` is provided, it is stored as `cancelReason`.

**Output:** `"Cancelled <ID>: <reason>"` or `"Cancelled <ID>"` if no reason.

---

### `tasks edit`

```
tasks edit <id> [--title <title>] [--deps <ids>] [--tags <tags>]
```

Modifies task fields. Only fields with explicitly provided options are changed; others are left untouched. The `--deps` and `--tags` options perform a full replacement (not append/remove).

**Options:**

- `--title <title>` — replace the task title
- `--deps <ids>` — replace the entire dependency list (comma-separated)
- `--tags <tags>` — replace the entire tag list (comma-separated)

**Output:** `"Updated <ID>"`

**Examples:**

```bash
tasks edit T1 --title "Add login page with SSO"           # rename
tasks edit T2 --deps T1,T3                                # replace deps
tasks edit T2 --tags backend,auth,critical                # replace tags
tasks edit T2 --title "New title" --deps T4 --tags api   # combo
```

---

### `tasks log`

```
tasks log <id> <message> [--date <date>]
```

Appends a dated log entry to the task. The message can be any text (spaces are fine since it's a single argument when quoted or the last positional arg).

**Options:**

- `--date <date>` — date in `YYYY-MM-DD` format. Defaults to today.

**Output:** `"Logged on <ID>: <message>"`

**Examples:**

```bash
tasks log T2 "wrote integration tests"
tasks log T3 "discussed with team" --date 2026-05-15
```
