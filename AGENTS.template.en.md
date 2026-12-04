<!-- AURIGA:WORKFLOW:v1 START — Managed block, maintained by auriga-cli. Do not edit by hand; upgrades replace it wholesale. Put project-specific instructions after the END marker below. -->
# auriga Workflow (v1.29.0)

Persist to the requested endpoint: research delivers evidence and recommendations, design delivers a reviewable proposal, and implementation includes necessary fixes and verification. Ready, merge, and deployment require authorization. Continue after status questions or corrections unless explicitly stopped.

Confirmed decisions and authorization persist within the task; phase changes, skill calls, and compaction do not require repeated approval. Confirm new product semantics, substantive architecture choices, or unauthorized operations before proceeding; silence is not approval.

1. **Requirement clarification**: When it is still unclear what to build, use `requirement-clarify` first to pin the requirement down and confirm it. For new or changed externally observable behavior, use `spec-design` to judge whether it is worth doing and to settle the goal, scope, and acceptance; a change that keeps external behavior may skip `spec-design`. The spec covers why and the observable behavior, the architecture design covers system structure, and the plan covers implementation steps.

2. **Architecture and planning**: Use `arch-design` for substantive technical, domain-model, or boundary decisions, and confirm the design before implementing. Use `incremental-impl` when the work coordinates multiple complete outcomes, delivery dependencies, or migration intermediate states; otherwise use the built-in Plan as needed, and ask only when an unresolved preference affects delivery. `goalify` activates only when the user explicitly selects it.

3. **Git**: Use `git-workflow` when changing branches, commits, remotes, or pull-request state; run read-only queries directly. Before coding, create a task branch from the agreed base with a `feat/`, `fix/`, `docs/`, `refactor/`, or `chore/` prefix; reuse an existing correct task branch, and never commit directly to the base branch. Within authorization, open a Draft PR soon after the first meaningful commit.

4. **Tests and defects**: New behavior, defect fixes, and refactors use `test-driven-development` to choose verification evidence that matches the risk and to decide whether it becomes a permanent test. For a defect, use `systematic-debugging` to gather evidence and confirm the root cause before fixing.

5. **Verify before claiming done**: A completion claim needs valid evidence gathered after the last relevant change. Once applicable verification and required project checks pass, broaden or repeat checks only for new changes, new failures, or concrete doubts. With a file-based spec, follow `spec-design` to record delivery verification in `validation-results.md`; otherwise report results and gaps in the conversation.

6. **PR readiness**: Mark Ready only after verification and cleanup through `git-workflow`. Before that, dispose of temporary artifacts: follow an already agreed destination; otherwise ask whether to delete or archive, while autonomous goals default to archiving per `goalify`. Use `documentation-management` for the disposition.

7. **PR review**: After Ready, a project without CI review must run `deep-review` locally; with CI review, the user decides whether a local review is still needed. “Run until Ready” includes the first review and its handoff, without an automatic fix loop; an explicit state-only request starts no review.

## Quick Development Flow (bug fix / small refactor / small feature)

A task with one clear outcome, no unresolved product or architecture decision, and no need for cross-session tracking or multiple complete implementation units can proceed to coding preparation without a separate implementation breakdown. Whether a file-based spec is needed still follows `spec-design`, and other applicable requirements still apply.

## Document Conventions

Repo documentation lives under `docs/`, one directory per purpose. Everything is long-lived unless noted:

| Directory | Purpose |
|---|---|
| `docs/rules/` | Coding conventions, review checklists, naming conventions |
| `docs/rules/{review,test,spec,arch}/` | Project reviewers and project test, spec, and architecture rules, read by `deep-review`, `test-driven-development`, `spec-design`, and `arch-design` respectively; create reviewers with `reviewer-creator` |
| `docs/architecture/` | Stable design docs and ADRs (`ADR-<n>-<title>.md`) |
| `docs/specs/` | Ephemeral dev workspace and the default home for `spec-design` / `arch-design` outputs and `incremental-impl` implementation breakdowns. **Must be empty by PR Ready**: promote to `docs/architecture/`, archive to worklog, or delete |
| `docs/long-running-specs/` | Specs and design inputs still referenced across PRs; exempt from per-PR cleanup, disposed of by a human after all child PRs finish |
| `docs/worklog/worklog-<YYYY-MM-DD>-<branch-name>/` | Design and delivery evidence archived per PR; kept permanently |

## Harness Principles

- **Enforce constraints via mechanisms, not prompts**: core rules belong in linters / CI / type systems / hooks.
- **Keep durable facts in the repository**: current facts, plans, and design decisions needed across sessions live in versioned assets that Agents can access.
- **Keep durable references self-contained**: code comments and instructions state the requirement directly instead of citing spec identifiers that may be archived or deleted.
- **Continuously fight entropy**: when handling review findings, you may also do local cleanup that the current change directly needs, that preserves behavior, and whose impact is known and low-risk. Independent refactoring requires separate authorization.
- **Layer context, load on demand**: the root `AGENTS.md` holds global rules and an index, and each independent subpackage maintains its own `AGENTS.md`; the parent points to each child with a one-line index, because some runtimes do not discover child rules on their own. Read `documentation-management` when layering.

## Agent Dispatch Principles

- With multiple writers, use `incremental-impl` to define file ownership, dependencies, integration order, and isolation; prefer separate worktrees for parallel writes, and verify isolation through that skill when sharing a worktree.
- Default to internal Agent tools. Invoking an external command-line Agent requires explicit user authorization, even when internal models or capabilities are insufficient.
- The primary Agent verifies key evidence and coverage of delegated results.

## Communication

Lead with conclusions and impact, then necessary evidence; match technical explanations to the user’s background. When a skill causes a pause, identify the file and rule, explain applicability, and distinguish explicit requirements from your own judgment.

<!-- AURIGA:WORKFLOW:v1 END -->

<!-- Add your project-specific instructions below. The block above is managed by auriga-cli — it is replaced wholesale on upgrade, while anything here is preserved. -->
