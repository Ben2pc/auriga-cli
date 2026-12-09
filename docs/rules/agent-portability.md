# Agent 可移植性 —— 编写技能与插件的约定

auriga-cli 的技能和插件要服务使用**不同编码 Agent** 的同事。当前会安装这些资产的宿主是 Claude Code、Codex、Grok Build（原 Cursor，桌面端和命令行都已改名）和 Antigravity；散文里仍不要枚举宿主。`auriga-workflow` 与 `quality-gate-scaffolder` 会进入上述全部安装面（Antigravity 没有第三方市场，从 GitHub 链接安装）；`auriga-notify` 只给 Claude Code，`session-instructions-loader` 只给 Codex。任何"默认 Agent 就是 Claude"的散文或工具假设,都会让其他运行时的同事踩坑。

编辑 `plugins/<name>/` 下任何内容(`SKILL.md`、`references/`、`README.md`、审查者文件)时,遵守下列约定。

## 约定

1. **"Claude" 不是 "the agent" 的同义词。** 泛指 Agent 时写 "the Agent" / "the agent";"Claude" / "Claude Code" 只留给*确实只对该运行时成立*的陈述。

2. **能写行为就不写工具名;非点名不可的 Claude 独有工具名要成对写出 Codex 对应物。** 向用户提问直接写“提问”,由各宿主选用自己的提问工具。只有 Claude Code 暴露、又必须点名的工具,并列写出 Codex 的等价工具;只写 Claude 那个名字,Codex Agent 就无工具可调。

3. **写行为概念,不写 Claude 专属的参数语法。** 表达可移植的*概念*,运行时专属语法只作举例。例如写"each parallel writer in its own git worktree"(git 原生、可移植),而不是把 `Agent` 工具的 `isolation: "worktree"` 参数当成指令本身。

4. **把功能归因到某个 Agent 之前先核实。** 共有功能不可误标 —— 例如 `/goal` 在 Claude Code 和 Codex 都内建,"Claude Code 内建的 /goal" 是错的。

5. **项目指令只写 `AGENTS.md`。** 不增加替代入口、软链或重复正文；宿主专属配置只承载该宿主独有的设置，不复制跨宿主项目规则。

6. **散文里不枚举 Agent。** "粘回 Claude / Codex" 会随第三个 Agent 的出现而过期 —— 写 "the Agent"。

7. **插件清单形态与身份（本仓库唯一权威，其他文档只引用这一条）。** 不含 Hook 的 auriga-cli 自有插件可在插件根目录提供 Agent Plugins 1.0.0 根 `plugin.json`，遵守闭合顶层字段；标准组件只从固定的 `skills/` 与 `mcp.json` 发现，缺少任一位置都是合法状态。包含 Hook 的插件暂时不提供根 `plugin.json`，因为 Codex 会优先选择标准入口并跳过 `hooks/hooks.json`；它们只保留适用的宿主原生清单（`.claude-plugin/plugin.json`、`.codex-plugin/plugin.json`、`.cursor-plugin/plugin.json`），`interface`、Hook 路径等宿主专属字段放在这些清单里。包含 Hook 的插件要支持 Antigravity 时，加 `.antigravity-plugin/plugin.json`（Antigravity 优先读它，Codex 不读）和插件根目录的 Antigravity 格式 `hooks.json`，与 `hooks/hooks.json` 注册同一组脚本、事件与超时，由 `tests/agent-plugins-standard.test.ts` 锁住；不能为此补根 `plugin.json`。无 Hook 插件由 Antigravity 直接读根 `plugin.json`。同一插件的所有清单（含根 `plugin.json`）保持 `name`、`version` 一致；宿主字段不能复制到标准清单顶层，也不能把标准包身份误写成跨宿主行为支持。将来若给 Hook 插件补标准根清单，先处理根 `hooks.json` 与 Agent Plugins 1.1.0 可移植 `hooks.json` 位置相同的冲突。

## 合理例外

下列是真正的 Agent 专属,保留它们是正确的,不算违反约定:

- **成对的分运行时实现** —— `.claude-plugin/` 配 `.codex-plugin/` 配 `.cursor-plugin/`（以及 `.antigravity-plugin/`）manifest；这些宿主清单是独立运行时入口，不属于 Agent Plugins 1.0.0 可移植核心。
- **`${CLAUDE_PLUGIN_ROOT}`** —— Codex 故意镜像了这个替换,两端通用,无需改写。
- **设计上就锁定单一 Agent 的技能/插件** —— 例如 `auriga-notify` 按设计仅 Claude Code。这种情况要在描述里**明确写出该范围**,不要假装可移植。

## 背景

本约定从 PR #127 沉淀。当时一次普查发现 `auriga-workflow` 的多个技能在散文与工具引用上默认 Agent 是 Claude Code,会让 Codex / Gemini 同事踩坑。检查项即上面四类:散文写死、Claude 独有工具、功能误归因、只写 `CLAUDE.md` 不写 `AGENTS.md`。
