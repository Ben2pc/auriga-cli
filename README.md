English | [中文](README.zh-CN.md)

# auriga-cli

A modular Claude Code harness — install only the parts you need.

This repo itself is a fully configured harness project. You can clone it to see the full setup, or use the CLI to install individual modules into your own project.

Auriga's harness design is inspired by several open-source skill and agent-workflow projects:

- [obra/superpowers skills](https://github.com/obra/superpowers/tree/main/skills)
- [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills)
- [mattpocock/skills](https://github.com/mattpocock/skills/tree/main)

## What's Included

| Module | Description |
|---|---|
| **Workflow** | `AGENTS.md` auriga workflow: requirement clarification -> TDD -> Review, Harness principles, Subagent usage guide |
| **Skills** | External development process skills — planning and playwright (`systematic-debugging`, TDD, spec authoring, architecture design, and completion-evidence discipline ship inside the workflow or `auriga-workflow` plugin) |
| **Recommended Skills** | Optional utility skills (e.g. `frontend-design`, `deprecation-and-migration`) you can add on top of the workflow skills |
| **Plugins** | Recommended Claude Code and Codex plugins — skill-creator, claude-md-management, playground, codex, auriga-workflow, quality-gate-scaffolder, auriga-notify, session-instructions-loader |

## Quick Start

### Install

There are two recommended ways to install:

1. Run the installer yourself:

```bash
npx -y auriga-cli
```

2. In an interactive Agent session, ask the Agent:

> Run `npx -y auriga-cli guide`, read the guide, then install the Auriga harness into this repository by following the steps it prints.

The guide command is intentionally non-interactive so an Agent can read the prerequisite checks, catalog inspection commands, install commands, reload step, and verification checklist in one place.

The leading `-y` belongs to `npx` (it auto-confirms package installation), **not** to `auriga-cli`.

Non-interactive install commands:

```bash
npx -y auriga-cli install --preset           # curated workflow core: AGENTS.md
                                             #   + workflow skills + auriga-workflow plugin
                                             #   (defaults: scope user, agent both, lang zh-CN)
npx -y auriga-cli install --preset-plugins-skills
                                             # skip AGENTS.md; install preset skills + auriga-workflow plugin
                                             #   (defaults: scope user, agent both)
npx -y auriga-cli install --all              # everything: workflow + skills + recommended + plugins
npx -y auriga-cli install recommended        # just the opt-in utility skills
npx -y auriga-cli install plugins --agent codex --plugin session-instructions-loader
npx -y auriga-cli install <type> [--flags]   # one of: workflow | skills | recommended | plugins
npx -y auriga-cli --help                     # full catalog + flags
```

`--preset` is atomic — it cannot be combined with a `<type>` or any filter flag, but it accepts `--scope`, `--agent`, and `--lang` (preset defaults: `user` / `both` / `zh-CN`, which differ from the per-category defaults). If the project already has its own instruction files, use `--preset-plugins-skills` to install the same preset skills and `auriga-workflow` plugin without touching `AGENTS.md`.

Exit codes: `0` success, `1` fatal (precheck / parse / fetch), `2` partial success — `stderr` lists per-category `[OK]/[FAIL]` and a `Retry:` hint. After install, reload the Agent session so the new `AGENTS.md` / skills / plugins / hook-plugin registrations are picked up.

### Web UI (opt-in)

For a browser-based view of what's installed and one-click apply, run:

```bash
npx auriga-cli web-ui
```

This boots a local server on `127.0.0.1`, opens your default browser, and serves a dashboard that scans the current project, shows each module's status (installed / not-installed / partial-install), and applies install / uninstall in a queue with live SSE progress. Re-running install is the update path — every installer is idempotent and overwrites in place. The server shuts down on its own ~15 s after the browser closes.

The UI is opt-in — `npx auriga-cli` still launches the TTY menu below.

### Interactive menu

```bash
npx auriga-cli
```

Interactive menu — select what to install:

```
? Select what to install:
  ◉ Recommended preset — AGENTS.md + workflow skills + auriga-workflow plugin
  ◯ Optional skills — opt-in utility skills (frontend-design, design-taste-frontend...)
  ◯ Other plugins — everything except auriga-workflow (auriga-notify, skill-creator, codex...)
```

The **Recommended preset** is checked by default and installs silently with the preset defaults (scope `user`, agent `both`, language `zh-CN`) — to fine-tune those, use the non-interactive `install --preset` flags. The other two items drill down into a per-item sub-selection. Plugin installation also asks which runtime to target: Claude Code, Codex, or both.

## Module Details

### Workflow

Installs `AGENTS.md` as the target project's single default workflow instruction file. Chinese is the default; English remains available with `--lang en`.

- **Extensible and upgradable**: the auriga workflow ships inside a managed block delimited by `<!-- AURIGA:WORKFLOW:v1 START/END -->` markers. Add your project-specific instructions *after* the END marker — re-running install upgrades the managed block in place and leaves your section untouched.
- A pre-marker Auriga `AGENTS.md` is backed up and migrated to the current managed format on the next install. A foreign `AGENTS.md` is kept as the user section below the managed block.
- Auriga project workflows manage only `AGENTS.md`; project-level `CLAUDE.md` files are not read, created, migrated, or removed.
- Covers: requirement clarification, TDD, code review, branch workflow, subagent orchestration

### Skills

Installs selected skills via `npx skills add`, targeting both Claude Code and Codex.

| Skill | Source | Description |
|---|---|---|
| playwright-cli | [microsoft/playwright-cli](https://github.com/microsoft/playwright-cli) | Browser automation and testing |

**Recommended Skills (opt-in utility skills — installed by `--all`, not by `--preset`):**

| Skill | Source | Description |
|---|---|---|
| deprecation-and-migration | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | Sunset, replace, or migrate legacy code — deprecation discipline |
| design-taste-frontend | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | Senior UI/UX engineer with metric-based design rules and strict component architecture |
| frontend-design | [anthropics/skills](https://github.com/anthropics/skills) | Distinctive, production-grade frontend UI generation that avoids generic AI aesthetics |
| make-interfaces-feel-better | [jakubkrehel/make-interfaces-feel-better](https://github.com/jakubkrehel/make-interfaces-feel-better) | Polish principles — animations, surfaces, typography, performance |

Supports both project and global installation scopes.

### Plugins

Installs selected plugins for Claude Code, Codex, or both. Claude Code uses `claude plugins install` and honors `--scope project|user`; Codex registers the marketplace via `codex plugin marketplace add/upgrade` (the right one is picked by reading `~/.codex/config.toml`), then installs each selected plugin with the native `codex plugin add <plugin>@<marketplace>` command. The Codex path requires a Codex CLI new enough to expose `codex plugin add`; on older versions the Codex-side install aborts with an upgrade hint.

Of the four plugins maintained in this repository, `quality-gate-scaffolder` exposes a root `plugin.json` compatible with [Agent Plugins 1.0.0](https://agent-plugins.org/specification). Standard clients discover its portable components only from the fixed `skills/` and `mcp.json` locations. Hook plugins temporarily omit the root `plugin.json` because current Codex discovery can otherwise select the standard package and skip `hooks/hooks.json`; `auriga-workflow`, `session-instructions-loader`, and `auriga-notify` retain their applicable host-specific Claude Code, Codex, or Cursor native manifests and Hook registry. `auriga-workflow` also ships `.antigravity-plugin/plugin.json` plus a root `hooks.json` in Antigravity's format; Antigravity reads that manifest ahead of any root `plugin.json`, and Codex does not read it. The Runtime column below lists hosts that can install each plugin. The CLI installer still targets Claude Code and Codex only.

Cursor indexes this repository through `.cursor-plugin/marketplace.json`, which currently lists `auriga-workflow` and `quality-gate-scaffolder`. Personal users add the GitHub repo with `cursor-agent plugin marketplace add https://github.com/Ben2pc/auriga-cli`, then install the listed plugins. Team or Enterprise plans can also add the same repo as a team marketplace from the Cursor dashboard.

Antigravity has no third-party marketplace: it installs plugins from its own official and partner marketplaces, a GitHub link, or a local directory. Install `auriga-workflow` and `quality-gate-scaffolder` with the commands below; run the same command again to upgrade:

```bash
agy plugin install https://github.com/Ben2pc/auriga-cli/tree/main/plugins/auriga-workflow
agy plugin install https://github.com/Ben2pc/auriga-cli/tree/main/plugins/quality-gate-scaffolder
```

`auriga-workflow` only provides plugin-bundled skills; it never scans, modifies, or deletes same-name skills installed previously as standalone copies. After a team upgrade, verify the plugin skill first, then remove obsolete copies and lock entries with `npx skills remove <skill-name>` or by hand. This small-team transition is coordinated directly instead of maintaining an automatic cleanup state machine in the installer.

Examples:

```bash
npx -y auriga-cli install plugins --agent both --plugin auriga-workflow
npx -y auriga-cli install plugins --plugin auriga-notify
npx -y auriga-cli install plugins --agent codex --plugin session-instructions-loader
```

| Plugin | Runtime | Description |
|---|---|---|
| skill-creator | Claude Code | Create and manage custom skills |
| claude-md-management | Claude Code / Codex | Audit and improve AGENTS.md / CLAUDE.md |
| playground | Claude Code / Codex | Build interactive HTML playgrounds |
| codex | Claude Code | Codex cross-model collaboration |
| auriga-workflow | Claude Code / Codex / Cursor / Antigravity | Auriga's end-to-end engineering workflow. It covers evidence-first diagnosis, risk-matched verification and selective permanent tests, requirement and architecture clarification, incremental implementation, bounded autonomous execution with human gates, tiered goal setting, conditional local deep review, turning constraint rules into mechanisms (including preventive rules and audits of Agent-facing text) and deriving rules from recurring mistakes, project-level verification skills, documentation management, and Git lifecycle enforcement. |
| quality-gate-scaffolder | Claude Code / Codex / Cursor / Antigravity | Scaffold stack-specific quality gates for Swift iOS, Kotlin Android, Python backend, TypeScript frontend, and Node tool repositories. |
| auriga-notify *(opt-in)* | Claude Code | macOS native notification plugin for Claude Code `Notification` events. Focus-aware sound-only mode, click-to-activate, per-project notification grouping, and migrated `config.json` / `icon.png` support. Not installed by `install --all`; install explicitly with `install plugins --plugin auriga-notify`. |
| session-instructions-loader | Codex | Codex-only SessionStart plugin that injects ancestor `AGENTS.md` files plus repo-configured extra instruction files. |

## Requirements

- Node.js >= 18
- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) (required only when installing Claude-target plugins)
- Codex CLI (required only for `install plugins --agent codex|both`)
- [Homebrew](https://brew.sh) (recommended for the `auriga-notify` plugin to use `alerter`)

## Development

- `npm test` — unit/integration tests (sub-second)
- `npm run test:e2e` — full tarball install e2e suite (~90-120s). Packs the actual npm tarball, installs it into a scratch project, and runs `auriga-cli install` against GitHub content pinned to the current HEAD SHA. The preflight uses `git branch -r --contains HEAD` — purely local, no network — so **HEAD must be reachable from a local remote ref** (a successful `git push` updates local remote refs synchronously; if someone else pushed, run `git fetch` first). The `plugins` and `--all` scenarios additionally require the `claude` CLI on PATH; they skip gracefully otherwise.

## License

MIT
