# auriga-workflow

The complete [auriga workflow](https://github.com/Ben2pc/auriga-cli) in one
plugin — every auriga-owned workflow skill plus the git lifecycle hooks that
enforce the workflow. Skills describe the workflow; hooks enforce it. Both
travel together so they share one distribution model and one install step.

## Skills

| Skill | What it does |
|---|---|
| `systematic-debugging` | Evidence-first diagnosis — establishes a repeatable verification path or a production evidence-collection path before permanent repair. |
| `incremental-impl` | Decomposes approved requirement changes into complete, verifiable implementation units, then coordinates incremental execution and integration. |
| `test-driven-development` | Minimal behavior-first TDD — requires risk-matched evidence and adds permanent tests only when stable contracts and reliable seams justify their maintenance cost. |
| `ambition` | Sets a higher goal — offers three goal tiers up to one that may look unrealistic, each with how to check it and when to fall back; the user chooses. Adapted from Addy Osmani's "Your Ambition is your Agent's Bottleneck". |
| `requirement-clarify` | Helps the user see the problem when the request is still vague — candidate readings, key terms, what was left unsaid — traces the request to its root problem with Socratic and first-principles questioning, and restates it as a requirement both sides confirm. Writes no spec. |
| `spec-design` | Turns an already-clear requirement into an implementable spec — a confirmed conversational requirement can be authoritative for simple work; traceable, handed-off, public-contract, or cross-PR work is persisted under `docs/specs/<topic>/` or an explicitly approved `docs/long-running-specs/<topic>/`. |
| `arch-design` | Technical design clarification — domain models, module boundaries, dependency direction, human-reviewed design records, and migration constraints. |
| `code-simplify` | Authorized code-level simplification — protects behavior, targets concrete maintenance cost, prunes low-value tests, and supports user-approved code-smell scans. |
| `session-compound` | Finds behaviors worth keeping from the current session or recent sessions, proposes concrete changes to rules, skills, or mechanisms, and applies only what the user approves. |
| `goalify` | Adds bounded autonomous execution to an explicitly selected goal, defaulting Ready-time temporary artifacts to archival so unattended runs can continue. |
| `deep-review` | Local multi-dimensional PR review — required when no CI review exists and optional by user choice when CI review already covers the PR. |
| `rule-mechanization` | Before a constraint is written into `AGENTS.md`, project rules, or a skill — preventive rules included — checks whether it can become a mechanism — structure and architecture first (module and service boundaries, single responsibility, interfaces, dependencies, directories, business-driven domain and view models), then types, static checks, and tests — and proposes one; can also audit named rules, files, or the whole repo's Agent-facing text (inventory, classify, fix drift, mechanize, trim). Lands only what the user selects. |
| `mistake-proofing` | Turns a mistake that would recur into a rule, proposed from the first user correction, and hands it to `rule-mechanization`, which picks the mechanism and lands it. |
| `verifier-creator` | Creates and maintains project-level verification skills that launch, drive, and collect evidence from the real product; can also capture an ad-hoc verification method the Agent just used, and proves each check can fail. |
| `reviewer-creator` | Scaffolds a project reviewer at `docs/rules/review/<name>.md`; `deep-review` hosts supplements in a built-in dimension or dispatches explicit standalone dimensions. |
| `git-workflow` | The Git lifecycle skill — worktree safety, semantic commits, Chinese PR body headings, review feedback, and merge readiness. |
| `documentation-management` | Manages human and Agent documentation as distinct context assets, governs document lifecycle, and promotes durable decisions into `docs/architecture/`. |
| `docent` | Explicit-invocation code docent — a single dedicated subagent explains existing code, modules, or components with file:line evidence and useful visuals, in whatever form the agent judges clearest. |

## Hooks

| Hook | Event | Fires on | Action |
|---|---|---|---|
| `commit-reminder` | `PostToolUse` | File-edit tools: `Edit` / `Write` / `MultiEdit` / `NotebookEdit` (Claude Code) · `apply_patch` (Codex) · `Write` / `StrReplace` / `Delete` / `EditNotebook` (pre-rename Cursor) · `search_replace` (Grok Build) · `write_file` / `edit_file` (Antigravity) | When uncommitted diff vs `HEAD` exceeds 200 lines or 8 files **and** the last reminder was ≥ 5 minutes ago, injects `additionalContext` nudging the agent to commit at the next semantic boundary. Never blocks. Silent when no locatable git work tree. |
| `pr-create-guard` | `PostToolUse` | `gh pr create` | Fetches the new PR's body + title via `gh pr view`, injects a snapshot (headings + TODO counts) so the agent can self-verify against the required summary, acceptance criteria, and test plan, with design decisions, risks, and TODOs included only when substantive. Also flags titles that don't match Conventional Commits format with a soft nudge. Never blocks. |
| `pr-ready-guard` | `PreToolUse` | `gh pr ready` · `gh pr create` (when `--draft` / `-d` absent) | Hard-blocks (exit 2) on **structural** issues: unfinalized active specs under `docs/specs/`, scanner safety failures, or unpushed commits (`gh pr ready` only). On `gh pr ready` otherwise injects a body snapshot of the targeted PR (`--repo` / `-R` is honored). |
| `pr-merge-guard` | `PreToolUse` | `gh pr merge` | Hard-blocks (exit 2) while the PR body's `验收标准` or `验证计划` section still has unchecked `- [ ]` checklist items. English headings (`Acceptance criteria`, `Test plan`) and older Chinese aliases remain supported. Scoped to those two sections — unchecked items elsewhere (`后续事项` / `Remaining TODOs`) never block; fenced code blocks are skipped. Checks the PR the command targets: `--repo` / `-R` is forwarded, and a ref or repository that needs shell expansion is left unchecked. Fails open if `gh` can't read the body. |

## Structure

- `skills/<name>/SKILL.md` — one skill per directory, autoloaded by description.
- `skills/deep-review/references/reviewers/<name>.md` — per-dimension reviewer
  reference files (checklist + Detection table + Output contract). The main
  agent reads only the YAML frontmatter for orchestration and hands the file's
  absolute path to the reviewer subagent, which reads the body itself. Each
  file links to `references/reviewer-contract.md`, the shared rules every
  reviewer reads first.
- `hooks/hooks.json` — hook registry read by Claude Code, Codex, and Grok Build (formerly Cursor); `command` paths use `${CLAUDE_PLUGIN_ROOT}`.
- `hooks.json` — the same hooks in Antigravity's format (named group, Antigravity tool names, paths relative to the plugin root); a contract test keeps it aligned with `hooks/hooks.json`.
- `.antigravity-plugin/plugin.json` — Antigravity manifest.
- `scripts/*.mjs` — the four hook scripts plus shared `repo-root.mjs`, `hook-io.mjs` and `gh-pr-args.mjs`.

## Install

Installed automatically by `npx auriga-cli` — this plugin is registered in the
auriga-cli marketplace. Manual install:

```bash
claude plugins marketplace add Ben2pc/auriga-cli
claude plugins install auriga-workflow@auriga-cli
```

For Codex, register the marketplace:

```bash
codex plugin marketplace add https://github.com/Ben2pc/auriga-cli.git
```

Then enable `auriga-workflow` from the Codex plugin directory. The Codex alpha
also accepts `codex plugin add auriga-workflow@auriga-cli` directly. Codex
requires the hook system feature flag in `~/.codex/config.toml`:

```toml
[features]
codex_hooks = true
```

For Antigravity, install from the GitHub link and run the same command again to
upgrade (Antigravity has no third-party marketplace):

```bash
agy plugin install https://github.com/Ben2pc/auriga-cli/tree/main/plugins/auriga-workflow
```

## Behaviour parity between Claude Code and Codex

Both Agents share the same plugin payload and the same `${CLAUDE_PLUGIN_ROOT}`
substitution (Codex deliberately mirrors that name for OOTB compat with
Claude-Code-style plugins). The scripts produce identical outputs given
identical stdin payloads.

| Behaviour | Claude Code | Codex |
|---|---|---|
| `commit-reminder` → inject reminder (PostToolUse `additionalContext`) | ✅ | ✅ Codex reports file edits as `tool_name: "apply_patch"`. The matcher names that tool; the script keys off the working-tree diff, not `tool_name`. |
| `gh pr create` → inject body snapshot (PostToolUse `additionalContext`) | ✅ | ✅ |
| `gh pr ready` → block on structural issues (exit 2 + stderr) | ✅ | ✅ |
| `gh pr create` without `--draft` → block on structural issues (exit 2 + stderr) | ✅ | ✅ |
| `gh pr ready` → inject body snapshot when passing (PreToolUse `additionalContext`) | ✅ | ⚠️ Currently fail-open: Codex parses the field but does not surface it to the model yet. The block path is unaffected. |
| `gh pr merge` → block on unchecked Acceptance-criteria / Test-plan items (exit 2 + stderr) | ✅ | ✅ Block-path only — no `additionalContext`, so no fail-open gap. |

The remaining fail-open differs only in the **PreToolUse `additionalContext`
informational path** for `pr-ready-guard`: structural blocks fire identically,
and the two PostToolUse hooks (`commit-reminder`, `pr-create-guard`) are at full
parity.

Grok Build (formerly Cursor) loads the same `hooks/hooks.json`. Shell-tool matchers
list `Bash`, `Shell`, `PowerShell`, and Grok's `run_terminal_command`.
Antigravity reads only the root `hooks.json`, which registers the same scripts,
events, and timeouts in Antigravity's format (a named group, `run_command` for
the shell tool, its own file-edit tool names, and paths relative to the plugin
root); a contract test keeps the two registries aligned. The three PR guards key off the
command, not `tool_name`, and read `tool_input.command`, Grok's
`toolInput.command`, and Antigravity's `toolCall.args.CommandLine`.
`pr-create-guard` also reads pre-rename Cursor's `tool_output`, Grok's `toolResult`, and
Antigravity's `result` string (failure: non-empty `error` or
`Command exited with code N`).
`commit-reminder` is invoked by the file-edit matcher (including Grok's
`search_replace`) and then keys off the working-tree diff, not `tool_name`.

`commit-reminder`, `pr-ready-guard`, and `pr-merge-guard` locate the user
repo from the hook payload (`workspace_roots[0]`, then `workspaceRoot` /
`cwd`, then the first existing directory in `workspacePaths`) or
`CLAUDE_PROJECT_DIR` / `CURSOR_PROJECT_DIR` / `GROK_WORKSPACE_ROOT`, and only
then fall back to the process working directory. Checking `cwd` before
`workspacePaths` keeps Antigravity's real command working directory ahead of an
outer aggregate workspace root. Grok Build (formerly Cursor) and Antigravity start plugin hooks
inside the plugin cache, so `process.cwd()` alone is not the user project.

Grok Build ignores `PostToolUse` stdout, so `commit-reminder` and
`pr-create-guard` cannot inject model context there; the two `PreToolUse`
block paths (`pr-ready-guard`, `pr-merge-guard`) still work via exit code 2.
Under Antigravity, `PreToolUse` non-blocking exits (allow / snapshot
degradation) return `{"decision":"ask"}` with exit code 0 to hand commands back
to the host's existing permission policy (desktop rejects `{}` on `PreToolUse`,
while `"allow"` would bypass default prompts), `PreToolUse` blocks return
`{"decision":"deny","reason":...}` with exit code 0; only the deny reason
reaches the model, so the `gh pr ready` body snapshot is not delivered there.
Antigravity `PostToolUse` has no `additionalContext`: `commit-reminder` and
`pr-create-guard` return `{"overwriteResult": "<original result>\n\n<message>"}`
so the message is appended to the tool output the model sees, and return `{}`
when they have nothing to say or the payload carries no `result` string.

## Block signals (pr-ready-guard)

The block list is conservative and based on filesystem / git state only — no
body-text regex. `pr-ready-guard` fires on two routes — both publish a Ready PR,
so both must enforce the same structural baseline:

- **Route A**: `gh pr ready` (Draft → Ready transition)
- **Route B**: `gh pr create` without `--draft` / `-d` (creates Ready directly,
  bypassing Route A). The explicit `--draft=<value>` form follows cobra
  `BoolVar` semantics — truthy values (`1` / `t` / `true`, case-insensitive) opt
  out of Route B; falsy and empty values trigger the same structural
  enforcement as no flag at all.

1. **Unfinalized active specs under `docs/specs/`** (both routes): the dev-only
   temp workspace for `spec-design` / `arch-design` outputs; by PR Ready every
   spec must be promoted to `docs/architecture/`, archived to `docs/worklog/`,
   or deleted. Scanned recursively, so nested `docs/specs/<topic>/*.md` are
   caught.
2. **Unsafe or incomplete scan state** (both routes): symbolic-link scan roots,
   unreadable directories, or depth and entry limits block instead of failing
   open. Reported paths are escaped and bounded, and directory symbolic links
   are never followed.
3. **Unpushed commits on the current branch** (Route A only, and only when no PR
   ref is passed): the remote-side PR can't reflect what isn't pushed. Route B
   skips this — `gh pr create` pushes on demand.

On Route B, the block message also lists the `--draft` escape hatch as an
alternative remediation.

## Title format check (pr-create-guard)

After fetching the new PR's body, `pr-create-guard` reads the title and tests it
against Conventional Commits format `<type>(<scope>)?: <subject>`. Accepted
types: `feat` · `fix` · `docs` · `refactor` · `chore` · `test` · `perf` ·
`style` · `build` · `ci` · `revert`. When the title doesn't match, the injected
`additionalContext` adds a soft `Title format: ⚠ ...` nudge — PostToolUse never
blocks.

## Reminder thresholds (commit-reminder)

- **Lines**: uncommitted insertions + deletions > 200
- **Files**: uncommitted file count > 8
- **Rate limit**: ≥ 5 minutes since the last reminder (state in
  `.git/auriga-commit-reminder.last`)

Either threshold triggers the reminder. It is informational, never blocking.

## Test

```bash
node tests/commit-reminder.test.mjs    # smoke tests
node tests/pr-create-guard.test.mjs    # smoke tests
node tests/pr-ready-guard.test.mjs     # smoke tests
node tests/pr-merge-guard.test.mjs     # smoke tests
```

Tests live at the repo root `tests/` directory (shared with the rest of
auriga-cli) rather than inside the plugin folder, so plugin-only assets that
ship to users stay self-contained while dev-only smoke tests remain at the repo
level.

## Limits

- **Platform**: tested on macOS / Linux. Windows untested.
- **gh CLI required for PR hooks**: body snapshots use `gh pr view`. If `gh` is
  missing or unauthenticated, the PR hooks degrade gracefully, never crash.
- **commit-reminder requires git**: outside a locatable git work tree, the
  hook is a silent no-op.
