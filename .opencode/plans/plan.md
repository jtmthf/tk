# Plan: Convert tk to a Turborepo Monorepo

## Objective

Convert the single-package `tk` project into a monorepo using Turborepo and pnpm workspaces, splitting into two packages: `@tk/core` (the SDK) and `tk` (the CLI thin wrapper).

## Requirements Snapshot

- **R1:** Use Turborepo for task orchestration and caching.
- **R2:** Use pnpm workspaces as the package manager.
- **R3:** Split into `@tk/core` (API/SDK — all domain logic) and `tk` (CLI — thin wrapper).
- **R4:** `@tk/core` must have zero CLI dependencies (no `commander`, no `chalk`).
- **R5:** CLI commands must become thin wrappers that delegate to `@tk/core` operations.
- **R6:** Extract formal SDK operations (`createTask`, `startTask`, `completeTask`, `blockTask`, `unblockTask`, `cancelTask`, `markForReview`, `editTask`, `deleteTask`, `addLogEntry`, filter/query functions) into `@tk/core`.
- **R7:** All existing tests must pass from the monorepo root via `pnpm test`.
- **R8:** `tk` CLI must remain installable and functional globally via `pnpm link`.
- **R9:** Node 24+ requirement retained; no build step (run `.ts` directly).

## Scope

- Create monorepo scaffolding: root `package.json`, `pnpm-workspace.yaml`, `turbo.json`, base `tsconfig.json`.
- Create `packages/core/` with all domain types, parser, store, graph, errors, fuzzy matching, utilities, and operations.
- Create `packages/cli/` with Commander registration, chalk output formatting, error display, file path resolution, and entry point.
- Extract shared utilities (`nextId`, `csvList`, `dedup`, `today`, `inferPreviousStatus`) into `@tk/core`.
- Extract `findSimilarIds` / `levenshteinDistance` from `ui.ts` into `@tk/core/src/fuzzy.ts`.
- Extract all command business logic into `@tk/core/src/operations.ts` as pure functions operating on `TaskFile` objects.
- Rewrite CLI command files to be thin wrappers: `load → operation → save → output`.
- Split tests: unit tests for core logic in `@tk/core`, integration tests for CLI output in `@tk/cli`.
- Remove old root `src/` directory.
- Update `.gitignore`.

## Assumptions and Constraints

- Node 24+ runs `.ts` files directly — no build step, no `dist/` output. Turborepo tasks are `test` and `typecheck` only.
- `@tk/core` keeps `load()` and `save()` store functions (with `node:fs` dependency) for CLI convenience. Future REST API/MCP consumers will use `parse`/`serialize` and operations directly with their own persistence.
- All `TaskFile` mutations are in-place (matches current behavior). Operations return the affected `Task` for convenience.
- `commander` stays a CLI-only dependency. `chalk` stays CLI-only.
- Command file naming (`add.ts`, `start.ts`, etc.) and exported function names (`addTask`, `registerAdd`) preserved for backward compatibility of test imports.

## Risks and Areas Requiring Care

- **Import path resolution:** Node 24 must resolve `@tk/core` exports pointing to `.ts` source files (via `"exports"` in `package.json`). Verified with Node 24's built-in TS support. If issues arise, the `"exports"` field may need adjustment.
- **Test import updates:** `commands.test.ts` imports command functions from sibling files. Those imports must be updated to work from the `packages/cli/` location.
- **pnpm lockfile migration:** Switching from npm to pnpm requires removing `package-lock.json` and `node_modules/`, then running `pnpm install`. Dependencies are identical so no version changes needed.
- **`process.env['_TK_FILE']`:** Set by the `preAction` hook in `src/index.ts`. Must continue to work across workspace package boundaries — it's a runtime env var, unaffected by the split.
- **`npm link` → `pnpm link`:** The `tk` bin must be linkable. `pnpm link` from root or `pnpm link --global` from `packages/cli/` should work.

## Core Concepts

### Package Boundary

```
@tk/core                           tk (CLI)
─────────────                      ────────────
types.ts                           index.ts (entry + shebang)
errors.ts                          config.ts (file path resolution)
parser.ts (parse/serialize)        ui.ts (error formatting, withErrorHandler)
store.ts (load/save/flatten/...)   commands/*.ts (Commander registration + thin wrappers)
graph.ts (computePlan/toDOT/...)
fuzzy.ts (findSimilarIds)
utils.ts (nextId/csvList/dedup/today/inferPreviousStatus)
operations.ts (createTask/startTask/...)  ←── imported by CLI commands
```

### Operations API (excerpt)

```ts
// All operate on TaskFile in-place, return the affected Task
createTask(file: TaskFile, title: string, opts?: CreateTaskOptions): Task
startTask(file: TaskFile, id: string, opts?: { message?, date? }): Task
completeTask(file: TaskFile, id: string, opts?: { message?, date? }): Task
blockTask(file: TaskFile, id: string, reason: string, opts?: { date? }): Task
unblockTask(file: TaskFile, id: string, opts?: { message?, date? }): Task
cancelTask(file: TaskFile, id: string, reason?: string, opts?: { date? }): Task
markForReview(file: TaskFile, id: string, opts?: { message?, date? }): Task
editTask(file: TaskFile, id: string, changes: EditTaskOptions, opts?: { date? }): Task
deleteTask(file: TaskFile, id: string, opts?: DeleteTaskOptions): Task
addLogEntry(file: TaskFile, id: string, message: string, date?: string): LogEntry

// Queries (read-only)
filterTasks(tasks: Task[], filters: FilterOptions): Task[]
sortTasks(tasks: Task[], sortBy: 'priority' | 'due'): Task[]
searchTasks(tasks: Task[], query: string): Task[]
getNextActionable(file: TaskFile): Task | undefined
```

### CLI Command Pattern (after extraction)

```ts
// packages/cli/src/commands/start.ts
import { load, save, startTask } from '@tk/core';

export function startTaskCmd(filePath, id, opts, out = console.log) {
  const file = load(filePath);
  startTask(file, id, { message: opts.message });
  save(filePath, file);
  out(`Started ${id}`);
}
```

## Sub-Tasks

### Sub-Task 0: Create migration tracking tasks.tk (dogfood)

- **Status:** Pending
- **Objective:** Create a `tasks.tk` file in the repo root to track all sub-task progress, using only the `tk` CLI — no direct file edits. This proves the CLI works and serves as a coordination tool throughout the migration.
- **Related Requirements:** R8 (CLI must remain functional)
- **Dependencies and Preconditions:** Current `tk` CLI is globally linked and functional.
- **In Scope for This Sub-Task:**
  - Create `tasks.tk` using `tk init` and `tk add` commands.
  - Set dependencies between tracking tasks to mirror the migration order.
  - Use `tk list`, `tk next`, `tk plan` to verify the file is correct.
- **Out of Scope for This Sub-Task:** Any migration work (Sub-Task 1–5).
- **Instructions:**
  1. In the repo root, run `tk init` (creates `tasks.tk`).
  2. Add 5 tracking tasks:
     ```bash
     tk add "Set up monorepo root scaffolding (pnpm + turborepo + base config)" --tags "infra"
     tk add "Create @tk/core package (types, parser, store, graph, operations, etc.)" --tags "core" --deps T1
     tk add "Create @tk/cli package stubs (Commander wiring, file layout)" --tags "cli" --deps T2
     tk add "Rewrite CLI commands as thin wrappers (delegate to @tk/core)" --tags "cli,refactor" --deps T2 --deps T3
     tk add "Remove old root src/ and finalize (cleanup, verify global link)" --tags "cleanup" --deps T4
     ```
  3. Verify: `tk list`, `tk next`, `tk plan`.
- **Acceptance Criteria:**
  - `tasks.tk` file exists in repo root.
  - All 5 tracking tasks are present with correct IDs, titles, dependencies, and tags.
  - `tk next` shows T1 (first actionable task).
  - `tk plan` shows correct execution order.
  - File was created and managed exclusively via `tk` CLI commands (no manual edits).
- **Cautionary Points (Risks & Edge Cases):**
  - Do NOT edit `tasks.tk` directly. Use only `tk` commands.
  - If `tk add` generates sequential IDs (T1, T2, ...), verify they match the expected IDs for dependency declarations.
- **Testing Suggestions:**
  - `tk list` shows all 5 tasks.
  - `tk next` shows T1.
  - `tk deps T5` shows T4.
  - `tk plan` shows waves: [T1] → [T2] → [T3] → [T4] → [T5].
- **Done When:** Tracking file exists, is CLI-managed, and passes verification.

### Sub-Task 1: Set up monorepo root scaffolding

- **Status:** Pending
- **Objective:** Create the root monorepo configuration with pnpm workspaces and Turborepo.
- **Related Requirements:** R1, R2, R9
- **Dependencies and Preconditions:** None.
- **In Scope for This Sub-Task:**
  - Remove existing `node_modules/` and `package-lock.json`.
  - Rewrite root `package.json` as private workspace root with `turbo` scripts.
  - Create `pnpm-workspace.yaml` with `packages: ['packages/*']`.
  - Create `turbo.json` with `test` and `typecheck` pipeline tasks.
  - Update root `tsconfig.json` as a shareable base config (remove `include: ["src"]`, keep compiler options).
  - Create `packages/` directory.
  - Run `pnpm install` to generate `pnpm-lock.yaml`.
- **Out of Scope for This Sub-Task:** Moving source files into packages (Sub-Task 2, 3).
- **Instructions:**
  1. Delete `node_modules/` and `package-lock.json`.
  2. Rewrite root `package.json`:
     - Set `"private": true`.
     - Change `"name"` to `"tk-monorepo"`.
     - Remove `"bin"`, `"dependencies"` (commander/chalk move to CLI package).
     - Keep `"type": "module"`, `"engines": { "node": ">=24" }`.
     - Scripts: `"test": "turbo run test"`, `"typecheck": "turbo run typecheck"`.
     - devDependencies: only `turbo` (root should not duplicate package deps).
     - Add `"packageManager": "pnpm@11.0.9"` (match installed version).
  3. Create `pnpm-workspace.yaml`: `packages:\n  - 'packages/*'`.
  4. Create `turbo.json`:
     ```json
     {
       "$schema": "https://turbo.build/schema.json",
       "tasks": {
         "test": { "dependsOn": ["^test"] },
         "typecheck": { "dependsOn": ["^typecheck"] }
       }
     }
     ```
  5. Update `tsconfig.json`: remove `"include": ["src"]`, keep all compilerOptions. This becomes the base config extended by packages.
  6. Run `mkdir -p packages`.
  7. Run `pnpm install`.
- **Acceptance Criteria:**
  - `pnpm install` completes without errors.
  - `pnpm turbo --version` works.
  - `tsconfig.json` is valid JSON and has no `include`/`exclude` blocking package overrides.
- **Cautionary Points (Risks & Edge Cases):**
  - The root `package.json` must NOT have `"dependencies"` that conflict with workspace packages.
  - pnpm version must be compatible. Use `pnpm --version` to set `packageManager` field accurately.
  - Root devDependencies should only contain repo-wide tools (`turbo`), never package-specific tools (`typescript`, `@types/node`) — those belong in each package.
- **Implementation Suggestions:**
  - Use `pnpm --version` to check installed version before setting `packageManager`.
  - Verify `turbo.json` schema with `pnpm turbo --version` (which validates the config).
- **Testing Suggestions:** `pnpm install && ls packages/` (directory exists, empty).
- **Done When:** Root scaffolding is in place and `pnpm install` succeeds.

### Sub-Task 2: Create `@tk/core` package

- **Status:** Pending
- **Objective:** Create the core SDK package with all domain logic, types, parser, store, graph, errors, fuzzy matching, utilities, and operations.
- **Related Requirements:** R3, R4, R6
- **Dependencies and Preconditions:** Sub-Task 1 complete (root scaffolding exists).
- **In Scope for This Sub-Task:**
  - Create `packages/core/package.json` (name: `@tk/core`, no runtime deps).
  - Create `packages/core/tsconfig.json` extending root config, `include: ["src"]`.
  - Move and adapt: `types.ts`, `errors.ts`, `parser.ts`, `store.ts`, `graph.ts`.
  - Extract `fuzzy.ts` from `ui.ts` (`findSimilarIds`, `levenshteinDistance`).
  - Create `utils.ts` with `today`, `csvList`, `dedup`, `nextId`, `inferPreviousStatus`.
  - Create `operations.ts` with full SDK operations API.
  - Create `src/index.ts` barrel export.
  - Move and adapt test files: `parser.test.ts`, `store.test.ts`, `graph.test.ts`.
  - Create `fuzzy.test.ts` (extracted from `ui.test.ts`).
  - Create `operations.test.ts` (extract business logic tests from `commands.test.ts`).
- **Out of Scope for This Sub-Task:**
  - CLI-specific code (`config.ts`, `ui.ts` formatting, `commands/`, `index.ts`).
  - Updating CLI imports to use `@tk/core` (Sub-Task 4).
- **Instructions:**
  1. Create `packages/core/` directory structure:
     ```
     packages/core/
       package.json
       tsconfig.json
       src/
         index.ts
         types.ts
         errors.ts
         parser.ts
         parser.test.ts
         store.ts
         store.test.ts
         graph.ts
         graph.test.ts
         fuzzy.ts
         fuzzy.test.ts
         utils.ts
         operations.ts
         operations.test.ts
     ```
  2. `package.json`:
     ```json
     {
       "name": "@tk/core",
       "version": "0.1.0",
       "type": "module",
       "exports": { ".": "./src/index.ts" },
       "scripts": {
         "test": "node --test 'src/**/*.test.ts'",
         "typecheck": "tsc --noEmit"
       },
       "devDependencies": {
         "@types/node": "^22.0.0",
         "typescript": "^5.8.3"
       }
     }
     ```
  3. `tsconfig.json`:
     ```json
     { "extends": "../../tsconfig.json", "include": ["src"] }
     ```
  4. Move files from root `src/`:
     - `types.ts` → copy verbatim (no changes needed).
     - `errors.ts` → copy verbatim.
     - `parser.ts` → copy verbatim.
     - `parser.test.ts` → copy, update internal imports to use `'./parser.ts'` etc. (they already do).
     - `store.ts` → copy verbatim.
     - `store.test.ts` → copy, verify imports.
     - `graph.ts` → copy verbatim.
     - `graph.test.ts` → copy, verify imports.
  5. Create `fuzzy.ts`:
     - Extract `levenshteinDistance` and `findSimilarIds` from `src/ui.ts`.
     - These are pure functions — move as-is.
     - No `chalk` dependency.
  6. Create `fuzzy.test.ts`:
     - Extract `findSimilarIds` test cases from `src/ui.test.ts`.
  7. Create `utils.ts`:
     - `today(override?: string): string` — returns `override ?? new Date().toISOString().split('T')[0]!`.
     - `csvList(s: string): string[]` — splits on comma, trims, filters empty.
     - `dedup<T>(arr: T[]): T[]` — `[...new Set(arr)]`.
     - `nextId(tasks: Task[]): string` — scans flattened tasks for highest `T+n` numeric suffix. Needs `flatten` from store.
     - `inferPreviousStatus(task: Task): TaskStatus` — replays log to find status before most recent block. Extracted from `commands/unblock.ts`.
  8. Create `operations.ts`:
     - Import from `./types.ts`, `./store.ts`, `./utils.ts`, `./errors.ts`.
     - Each operation mutates `TaskFile` in-place and returns the affected `Task` (or `LogEntry` for `addLogEntry`).
     - Operations to implement:
       - `createTask(file, title, opts?)`: Generates next ID, creates `Task` object, attaches to parent or root. Returns task.
       - `startTask(file, id, opts?)`: Sets status→doing, adds log entry.
       - `completeTask(file, id, opts?)`: Sets status→done, adds log entry.
       - `blockTask(file, id, reason, opts?)`: Sets status→blocked, stores `blocked` reason, adds log entry.
       - `unblockTask(file, id, opts?)`: Calls `inferPreviousStatus`, restores status, deletes `blocked`, adds log entry.
       - `cancelTask(file, id, reason?, opts?)`: Sets status→cancelled, stores `cancelReason`, adds log entry.
       - `markForReview(file, id, opts?)`: Sets status→needs-review, adds log entry.
       - `editTask(file, id, changes, opts?)`: Applies title/deps/tags/priority/due/assignee mutations. Auto-blocks if doing task gets unmet deps.
       - `deleteTask(file, id, opts?)`: Validates dependents (unless force), removes task, cleans deps, optionally promotes subtasks.
       - `addLogEntry(file, id, message, date?)`: Appends log entry, returns `LogEntry`.
       - `filterTasks(tasks, filters)`: Filters by status/tag/priority/assignee/dueBefore/dueAfter.
       - `sortTasks(tasks, sortBy)`: Sorts by priority weight or due date.
       - `searchTasks(tasks, query)`: Case-insensitive search in title + log messages.
       - `getNextActionable(file)`: First todo task with zero unresolved deps.
     - Extract exact logic from current command files. Preserve behavior exactly.
     - Use `requireTask` for ID lookups (throws `TaskNotFoundError`, handled by CLI error wrapper).
  9. Create `operations.test.ts`:
     - Port relevant test cases from `commands.test.ts` that test pure business logic:
       - ID generation (sequential, gaps, non-numeric IDs).
       - Status transitions and log entry formats.
       - Event-sourcing unblock (infers correct previous status).
       - Dependency integrity auto-block on edit.
       - Subtask promotion on delete with `keepSubtasks`.
       - Filter/sort/search correctness.
     - Use a helper that creates a fresh `TaskFile` for each test.
     - No file I/O needed — test operations directly on in-memory `TaskFile`.
  10. Create `src/index.ts` barrel:
      - Re-export all types, constants, errors.
      - Re-export parse, serialize.
      - Re-export all store functions.
      - Re-export all graph functions and types.
      - Re-export fuzzy functions.
      - Re-export utility functions.
      - Re-export all operation functions.
  11. Run `pnpm install` from root to link workspace dependencies.
- **Acceptance Criteria:**
  - `pnpm --filter @tk/core typecheck` passes.
  - `pnpm --filter @tk/core test` passes.
  - `@tk/core` has zero dependencies on `commander`, `chalk`, or any CLI-specific code.
- **Cautionary Points (Risks & Edge Cases):**
  - `nextId` and `inferPreviousStatus` must exactly match current behavior.
  - `store.ts` `load`/`save` functions import `node:fs` — this is OK (Node-only package).
  - Test imports within `parser.test.ts` use `'./parser.ts'` style — ensure they resolve correctly in the new location.
  - `findSimilarIds` is used by `formatError` in CLI. After extraction, CLI imports it from `@tk/core` (Sub-Task 4 handles this).
- **Testing Suggestions:**
  - `pnpm --filter @tk/core typecheck`
  - `pnpm --filter @tk/core test`
- **Done When:** Core package typechecks and all core tests pass.

### Sub-Task 3: Create `@tk/cli` package

- **Status:** Pending
- **Objective:** Create the CLI thin-wrapper package with Commander registration, chalk formatting, and file I/O glue.
- **Related Requirements:** R3, R5, R8
- **Dependencies and Preconditions:** Sub-Task 2 complete (`@tk/core` exists and is importable).
- **In Scope for This Sub-Task:**
  - Create `packages/cli/package.json` (name: `tk`, depends on `@tk/core`, `commander`, `chalk`).
  - Create `packages/cli/tsconfig.json`.
  - Move `src/index.ts` → `packages/cli/src/index.ts` (stub; imports updated in Sub-Task 4).
  - Move `src/config.ts` → `packages/cli/src/config.ts`.
  - Create `packages/cli/src/ui.ts` (error formatting only, imports `findSimilarIds` from `@tk/core`).
  - Move all `src/commands/*.ts` → `packages/cli/src/commands/` (updated in Sub-Task 4).
- **Out of Scope for This Sub-Task:**
  - Updating command file internals to use `@tk/core` operations (Sub-Task 4).
  - Removing root `src/` (Sub-Task 5).
- **Instructions:**
  1. Create `packages/cli/` directory structure:
     ```
     packages/cli/
       package.json
       tsconfig.json
       src/
         index.ts
         config.ts
         ui.ts
         commands/
           add.ts
           block.ts
           cancel.ts
           delete.ts
           deps.ts
           done.ts
           edit.ts
           init.ts
           list.ts
           log.ts
           next.ts
           plan.ts
           review.ts
           search.ts
           show.ts
           start.ts
           tree.ts
           unblock.ts
           commands.test.ts
     ```
  2. `package.json`:
     ```json
     {
       "name": "tk",
       "version": "0.1.0",
       "description": "Text-based task format for humans and agents",
       "type": "module",
       "bin": { "tk": "./src/index.ts" },
       "engines": { "node": ">=24" },
       "scripts": {
         "test": "node --test 'src/**/*.test.ts'",
         "typecheck": "tsc --noEmit"
       },
       "dependencies": {
         "@tk/core": "workspace:*",
         "chalk": "^5.4.1",
         "commander": "^12.1.0"
       },
       "devDependencies": {
         "@types/node": "^22.0.0",
         "typescript": "^5.8.3"
       }
     }
     ```
  3. `tsconfig.json`:
     ```json
     { "extends": "../../tsconfig.json", "include": ["src"] }
     ```
  4. Move files from root `src/`:
     - `index.ts` → `packages/cli/src/index.ts` (copy first; imports updated in Sub-Task 4).
     - `config.ts` → `packages/cli/src/config.ts` (copy; no internal changes needed).
     - Create `packages/cli/src/ui.ts`:
       - Keep `formatError`, `handleError`, `withErrorHandler`.
       - Remove `levenshteinDistance` and `findSimilarIds` (moved to `@tk/core`).
       - `formatError` imports `findSimilarIds` from `@tk/core` and uses `chalk`.
     - All `commands/*.ts` files → `packages/cli/src/commands/` (copy first; rewritten in Sub-Task 4).
     - `commands.test.ts` → `packages/cli/src/commands/commands.test.ts` (copy first).
  5. Run `pnpm install` from root.
- **Acceptance Criteria:**
  - `packages/cli/` directory structure exists with all files.
  - `pnpm install` links `@tk/core` into CLI's node_modules.
  - (Typecheck and tests will fail until Sub-Task 4 updates imports.)
- **Cautionary Points (Risks & Edge Cases):**
  - The `bin` entry `"./src/index.ts"` must resolve correctly in the new location.
  - `workspace:*` protocol requires pnpm. It means "use the local workspace version."
- **Done When:** Files are in place and `pnpm install` succeeds.

### Sub-Task 4: Rewrite CLI commands as thin wrappers + update all imports

- **Status:** Pending
- **Objective:** Rewrite every CLI command file to delegate to `@tk/core` operations and update all import paths.
- **Related Requirements:** R5, R6
- **Dependencies and Preconditions:** Sub-Task 2, 3 complete.
- **In Scope for This Sub-Task:**
  - Update `packages/cli/src/index.ts` imports to `@tk/core` and local `./commands/`.
  - Update `packages/cli/src/ui.ts` to import `findSimilarIds` from `@tk/core`.
  - Rewrite each `packages/cli/src/commands/*.ts`:
    - Remove inlined business logic (status transitions, ID generation, tree manipulation).
    - Replace with calls to `@tk/core` operations.
    - Keep Commander registration exactly as-is.
    - Keep output formatting (chalk, `out()` calls, JSON serialization).
    - Remove local `today()`, `csvList()`, `dedup()`, `nextId()` — import from `@tk/core`.
  - Update `commands.test.ts` imports.
- **Out of Scope for This Sub-Task:** Changing test logic.
- **Instructions:**
  1. Update `packages/cli/src/index.ts`:
     - Keep `#!/usr/bin/env node` shebang.
     - Import command registrars from `'./commands/xxx.ts'` (relative paths unchanged).
     - The `preAction` hook stays unchanged.
  2. Update `packages/cli/src/ui.ts`:
     - Import `findSimilarIds` from `@tk/core`.
     - Remove local `levenshteinDistance` and `findSimilarIds` definitions.
     - Keep `formatError`, `handleError`, `withErrorHandler` as-is.
  3. Rewrite each command file. Pattern for each status-transition command (`start`, `done`, `block`, `unblock`, `cancel`, `review`):

     ```ts
     import type { Command } from 'commander';
     import { load, save } from '@tk/core';
     import { startTask } from '@tk/core'; // adjust function name per command
     import { withErrorHandler } from '../ui.ts';

     export function startTask(
       filePath: string,
       id: string,
       opts: { message?: string },
       out = console.log,
     ): void {
       const file = load(filePath);
       startTask(file, id, { message: opts.message });
       save(filePath, file);
       out(`Started ${id}`);
     }

     export function registerStart(program: Command): void {
       program
         .command('start <id>')
         .description('Mark a task as doing ([ ] → [>])')
         .option('-m, --message <msg>', 'custom log message')
         .action(
           withErrorHandler((filePath, id: string, opts: { message?: string }) => {
             startTask(filePath, id, opts);
           }),
         );
     }
     ```

     Pattern for `add`:

     ```ts
     import { load, save, createTask, csvList } from '@tk/core';
     // addTask calls load → createTask(file, title, opts) → save → out
     ```

     Pattern for `edit`:

     ```ts
     import { load, save, editTask } from '@tk/core';
     // editTask calls load → editTask(file, id, changes) → save → out
     ```

     Pattern for `delete`:

     ```ts
     import { load, save, deleteTask } from '@tk/core';
     ```

     Pattern for `log`:

     ```ts
     import { load, save, addLogEntry } from '@tk/core';
     ```

     Pattern for `list`:

     ```ts
     import { load, flatten, filterTasks, sortTasks, MARKER_FROM_STATUS } from '@tk/core';
     // Keep chalk output formatting and JSON output in CLI
     ```

     Pattern for `search`, `next`: similar — use query functions from core, keep output formatting in CLI.
     Pattern for `show`, `tree`, `deps`: primarily output formatting — import store/types from `@tk/core`, keep rendering in CLI.
     Pattern for `plan`: import graph functions from `@tk/core`, keep chalk/DOT/Mermaid/JSON formatting in CLI.
     Pattern for `init`: trivial — import `load`, `save`, `TaskFile` from `@tk/core`.

  4. Update `commands.test.ts`:
     - Change `'../store.ts'`, `'../types.ts'`, `'../errors.ts'`, `'../ui.ts'` imports to `'@tk/core'`.
     - Command function imports (`addTask`, `startTask`, etc.) stay as `'./add.ts'` etc.
     - Some tests verify business logic through the CLI wrapper — these should still pass since wrapper delegates to core.
  5. Run `pnpm install` from root.

- **Acceptance Criteria:**
  - `pnpm --filter tk typecheck` passes with zero errors.
  - `pnpm --filter tk test` passes with all tests green.
  - Every CLI command file is under 50 lines (excluding Commander registration).
  - No CLI file imports `commander` types except `import type { Command } from 'commander'` at the top.
- **Cautionary Points (Risks & Edge Cases):**
  - `csvList` is used in both `add.ts` and `edit.ts` — import from `@tk/core` in both.
  - `today` is used in many commands. Import from `@tk/core`. The `TK_TODAY` env var is already handled by `today` in core if we design it right (accept optional override).
  - Commander's `.action(withErrorHandler(...))` pattern must still catch errors from core operations (e.g., `TaskNotFoundError`). This works because core throws the same error classes.
  - The `edit` command's auto-block behavior must be preserved — this logic lives in `editTask` in core.
- **Implementation Suggestions:**
  - Process commands one at a time: rewrite → verify typecheck → move to next.
  - Start with the simplest commands (`start`, `done`, `block`, `cancel`, `review`) to validate the pattern, then tackle `add`, `edit`, `delete`.
  - Keep the existing Commander `.option()` definitions exactly as-is — only change the action handler's body.
- **Testing Suggestions:**
  - `pnpm --filter tk typecheck`
  - `pnpm --filter tk test`
  - After all commands done: `pnpm typecheck && pnpm test` from root.
- **Done When:** All CLI files typecheck and all tests pass.

### Sub-Task 5: Remove old root `src/` and finalize

- **Status:** Pending
- **Objective:** Clean up old files, update `.gitignore`, verify the full system works.
- **Related Requirements:** R7, R8
- **Dependencies and Preconditions:** Sub-Task 4 complete (all tests pass, all typechecks pass).
- **In Scope for This Sub-Task:**
  - Delete root `src/` directory.
  - Update `.gitignore` for turborepo cache (`.turbo/`).
  - Verify `pnpm link` works.
  - Verify `pnpm test` and `pnpm typecheck` from root.
- **Out of Scope for This Sub-Task:** Any source code changes.
- **Instructions:**
  1. Delete root `src/` directory.
  2. Update `.gitignore`:
     - Keep `node_modules/`.
     - Add `.turbo/`.
  3. Verify from root:
     ```bash
     pnpm typecheck    # turbo runs typecheck in all packages
     pnpm test         # turbo runs test in all packages
     ```
  4. Verify global linking:
     ```bash
     pnpm link --global   # from root
     which tk
     tk --version
     cd $(mktemp -d) && tk init && tk add "test task" && tk list
     ```
- **Acceptance Criteria:**
  - Root `src/` no longer exists.
  - `pnpm typecheck` and `pnpm test` pass from root.
  - `tk` command works globally after `pnpm link`.
  - `.gitignore` includes `.turbo/`.
- **Cautionary Points (Risks & Edge Cases):**
  - Ensure no other files reference `src/` path before deleting.
  - If `pnpm link --global` from root doesn't work, try `cd packages/cli && pnpm link --global`.
- **Testing Suggestions:**
  - `pnpm typecheck && pnpm test`
  - `pnpm link --global && tk --help && tk --version`
- **Done When:** Cleanup complete, all verifications pass.

## Final Integration & Verification

- **System-Wide Test:** `pnpm test` from root must pass all tests across both packages.
- **Typecheck:** `pnpm typecheck` from root must pass with zero errors.
- **CLI Smoke Test:** After `pnpm link`, run:
  ```bash
  tk --help
  tk --version
  cd $(mktemp -d) && tk init && tk add "test task" && tk list
  ```
- **Tracking File Verification:** Throughout the migration, use `tk` commands to track progress:
  ```bash
  tk next              # show next actionable task
  tk start T<n>        # begin a sub-task
  tk done T<n>         # complete a sub-task
  tk log T<n> "message"  # record decisions or blockers
  tk plan              # verify dependency ordering
  ```
  The `tasks.tk` file must remain valid and CLI-managed at every stage.
- **Completion Checklist:**
  - [ ] Root `package.json` is private workspace with turborepo scripts.
  - [ ] `pnpm-workspace.yaml` exists with `packages: ['packages/*']`.
  - [ ] `turbo.json` exists with `test` and `typecheck` tasks.
  - [ ] `@tk/core` has zero CLI dependencies (no commander, no chalk).
  - [ ] `@tk/core/src/operations.ts` exports full SDK API.
  - [ ] `@tk/core/src/index.ts` is a complete barrel export.
  - [ ] All CLI commands are thin wrappers (load → operation → save → output).
  - [ ] No business logic remains in `packages/cli/` command files.
  - [ ] All tests pass from root via `pnpm test`.
  - [ ] Root `src/` directory removed.
  - [ ] `.gitignore` updated with `.turbo/`.
  - [ ] `tk` CLI works globally after `pnpm link`.

## Open Questions

- None. All design decisions confirmed with user.
