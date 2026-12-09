<!-- AURIGA:WORKFLOW:v1 START — 受管区块,由 auriga-cli 维护,请勿手改;升级会整块覆盖。工程专属规则写在下方 END 标记之后。 -->
# auriga 工作流 (v1.29.0)

按用户请求确定完成条件并持续推进：调研交付证据与建议，设计交付可审查方案，实现包含必要修复与验证；待评审、合并和部署以授权范围为准。状态询问或要求纠正不终止原任务，明确停止除外。

已确认决定和授权在任务内持续有效，阶段切换、技能调用或上下文压缩不要求重复批准。新增产品语义、实质架构取舍或未授权操作须先确认；沉默不算批准。

1. **需求澄清**：要做什么还说不清时，先用 `requirement-clarify` 把需求说清并确认。新增或改变外部可见行为时，用 `spec-design` 判断值不值得做，并定下目标、范围和验收；外部行为不变时可以跳过 `spec-design`。规格写为什么做和用户可观察的行为，架构设计写系统结构，计划写实施步骤。

2. **架构与计划**：实质性的技术方案、领域模型或边界调整用 `arch-design`，设计确认后再实现。要协调多个完整结果、交付依赖或迁移中间状态时用 `incremental-impl`；其余工作按需用内置 Plan，只在未决偏好影响交付时询问。`goalify` 只在用户明确选择时启用。

3. **Git**：改变分支、提交、远端或拉取请求状态时用 `git-workflow`，只读查询直接执行。写码前从约定基准建立任务分支，前缀 `feat/`、`fix/`、`docs/`、`refactor/`、`chore/`；已有正确的任务分支就沿用，禁止直接提交基准分支。授权范围内，首个有意义的提交后尽早创建 Draft PR。

4. **测试与缺陷**：新增行为、缺陷修复和重构按 `test-driven-development` 选择与风险相称的验证证据，并判断是否沉淀为永久测试。缺陷在修复前先用 `systematic-debugging` 取证并确认根因。

5. **验证后再说完成**：完成声明要有最后一次相关修改之后的有效证据。适用的验证和项目必需检查通过后，只因新变化、新失败或具体疑点才扩大或重复检查。有文件化规格时按 `spec-design` 把交付验证记到 `validation-results.md`，没有时在对话里汇报结果与缺口。

6. **PR 就绪**：按 `git-workflow` 完成验证与整理后才标 Ready。临时产物在此之前处置：去向已明确的照做，否则提问是删除还是归档，自主目标按 `goalify` 默认归档；处置用 `documentation-management`。

7. **PR 评审**：Ready 后，没有持续集成评审（CI Review）的项目必须在本地运行 `deep-review`；有的话由用户决定是否还要本地评审。“跑到待评审”包含首次评审和结果交接，不自动循环修复；用户明确只要求改状态时不启动评审。

## 快速开发流程（缺陷修复 / 小重构 / 小功能）

任务只有单一明确结果，没有未决的产品或架构决定，也不需要跨会话跟踪或拆成多个完整实施单元时，可以直接进入编码前准备，不另写实施拆分。是否需要文件化规格仍按 `spec-design` 判断，其余适用要求不变。

## 文档规范

仓库文档统一放 `docs/` 下，按用途分目录。没有另外注明的都长期维护：

| 目录 | 用途 |
|---|---|
| `docs/rules/` | 编码规范、评审清单、命名约定 |
| `docs/rules/{review,test,spec,arch}/` | 项目审查者和项目的测试、规格、架构规则，分别由 `deep-review`、`test-driven-development`、`spec-design`、`arch-design` 读取；审查者用 `reviewer-creator` 创建 |
| `docs/architecture/` | 稳定设计文档和 ADR（`ADR-<序号>-<标题>.md`） |
| `docs/specs/` | 开发期的临时工作区，默认放 `spec-design`、`arch-design` 的输出和 `incremental-impl` 的实施拆分。**PR Ready 前必须清空**：晋升到 `docs/architecture/`、归档到 worklog 或删除 |
| `docs/long-running-specs/` | 跨 PR 仍被引用的规范与设计输入；不参与单个 PR 的清理，全部子 PR 结束后由人工处置 |
| `docs/worklog/worklog-<YYYY-MM-DD>-<branch-name>/` | 按 PR 归档的设计与交付证据，永久保留 |

## 运行框架原则

- **约束靠机制执行，不靠提示词**：核心规则尽量用 linter / CI / 类型系统 / hook 执行。
- **仓库保存长期事实**：跨会话要用的当前事实、计划和设计决定，存进 Agent 能访问的版本化资产。
- **长期引用保持自足**：代码注释和指令直接写清要求，不引用可能归档或删除的规格编号。
- **持续对抗熵增**：处理评审发现时，可以顺手完成当前修改直接需要、行为不变、影响确定的低风险局部整理；独立重构须另获授权。
- **上下文分层，按需加载**：根 `AGENTS.md` 只放全局规则和索引，独立子包维护自己的 `AGENTS.md`；父级用单行索引指向子级，因为有的运行时不会自动发现子级规则。分层时读取 `documentation-management`。

## Agent 分发原则

- 有多个写入者时，用 `incremental-impl` 明确文件所有权、依赖、集成顺序和隔离方式；并行写入优先用独立工作树，共用工作树时按该技能核实隔离。
- 默认使用内部 Agent 工具；调用外部命令行 Agent 必须获得用户明确授权，内部模型或能力不足时也不例外。
- 主代理核验委派结果的关键证据和覆盖。

## 沟通

先给结论与影响，再给必要证据；技术解释匹配用户背景。因技能暂停时指出具体文件和规则，说明适用原因，区分明确要求与自身判断。

<!-- AURIGA:WORKFLOW:v1 END sha256=98292f9c727b0af5 -->

<!-- 在下方添加你的工程专属规则。上方受管区块由 auriga-cli 维护,升级时整块替换;此处内容会被保留。 -->

# auriga-cli 工程专属规则

这个仓库是一个带有 auriga Workflow 的示例项目：受管工作流区块放在最前面，仓库专属规则写在 END 标记下面。项目指令只使用根目录 `AGENTS.md`。

`auriga-cli` 是一个用于安装 workflow docs、skills、recommended skills 和 plugins 的 Interactive CLI。产品工作流模板位于根目录，文件名是 `AGENTS.template.zh-CN.md` 和 `AGENTS.template.en.md`；它们会安装为用户项目的 `AGENTS.md`。

完整的开发者指南位于 `docs/architecture/auriga-cli-dev-guide.md`。这个根文件应尽量只保留可执行的仓库指令和示例安装形态。

## 仓库结构

重要的运行时文件：

- `src/utils.ts` 负责 `DEFAULT_WORKFLOW_TEMPLATE_FILE`、`LANGUAGES` 和 `CONTENT_FILES`。
- `src/workflow.ts` 读取模板源文件，并写入用户项目的 `AGENTS.md`。
- `src/workflow-docs.ts` 负责用户项目的指令文件名。
- `src/workflow-markers.ts` 负责受管区块 marker 协议。
- `plugins/auriga-workflow/` 负责 workflow skills 和 git 生命周期钩子。
- `plugins/session-instructions-loader/` 负责 Codex SessionStart 的祖先指令注入。
- 不含 Hook 的自有插件可用 `plugins/<name>/plugin.json` 提供 Agent Plugins 1.0.0 根 `plugin.json`，标准组件只从固定的 `skills/` 与 `mcp.json` 发现。当前包含 Hook 的插件暂时不提供根 `plugin.json`，避免 Codex 选择标准入口后跳过 `hooks/hooks.json`；这些插件保留适用的 `.claude-plugin/plugin.json`、`.codex-plugin/plugin.json`、`.cursor-plugin/plugin.json` 和宿主专属 Hook 路径。要原生支持 Antigravity 的 Hook 插件另加 `.antigravity-plugin/plugin.json`（Antigravity 优先读它，Codex 不读），并在插件根目录放 Antigravity 格式的 `hooks.json`，由契约测试锁住它与 `hooks/hooks.json` 注册相同的脚本。
- `.codex/session-instructions-loader.json` 在这个仓库里有意设置为 `{ "ancestorLevel": 1 }`；SessionStart 不额外注入项目指令文件。
- `.claude/` 只保留本地设置和外部 skill 的符号链接。不要在其中复制项目指令。
- `ui/` 是独立工具链的 Web UI 子项目，规则见 `ui/AGENTS.md`；改动该目录前先读它。

这个区域的关键测试：

- `tests/content-fetch.test.ts` 检查 runtime content fetch 的输入和旧版模板回退。
- `tests/workflow-install.test.ts` 检查模板源文件是否仍然会安装为用户项目的 `AGENTS.md`。
- `tests/spec-design.test.ts` 包含对 workflow 模板和指令入口契约的仓库级检查。
- `tests/session-instructions-loader.test.mjs` 检查 SessionStart 行为。
- `tests/tarball-shape.test.ts` 检查运行时读取不会依赖未随包发布的 tarball 路径。
- `tests/agent-plugins-standard.test.ts` 检查无 Hook 插件的标准根清单、Hook 插件的原生入口、版本同步、固定 Skills 发现位置和宿主范围。

## 版本管理

`package.json` 是 CLI 版本号。只要要发布用户可见的交付内容，就必须先提升版本，通常和下面这些变更放在同一个 PR 里：

- `src/`
- `.claude-plugin/marketplace.json`
- `.agents/plugins/marketplace.json`
- `extra_plugin_configs.json`
- `skills-lock.json` 的结构性变化
- `.agents/skills/<name>/SKILL.md` frontmatter 的 `description:`
- `AGENTS.template.zh-CN.md` / `AGENTS.template.en.md`
- `README.md` / `README.zh-CN.md` 中改变 CLI 安装、发布、运行时行为或用户可见 package 说明的内容

以下情况不需要提升版本：

- 根目录 `AGENTS.md` 开发指令
- `.cursor-plugin/marketplace.json` 与 `plugins/<name>/.cursor-plugin/plugin.json`（只给 Cursor 索引本仓库插件，不进 CLI 内容清单）
- `.claude/skills/<name>` 软链
- `tests/`, `docs/`, `tsconfig*.json`, `.github/`
- `README.md` / `README.zh-CN.md` 的纯仓库文档同步，例如 plugin payload 说明、开发协作说明、表述澄清；若只同步 plugin payload 内容，按插件自己的 manifest version 判断
- `plugins/<name>/*` 下仅变更 plugin payload 的内容，且 freshness 由插件自己的 marketplace/version 路径负责时
- 仅刷新外部 skill 的正文或 hash，且没有结构性锁文件字段变化或 frontmatter `description:` 变化时

发布流程：合并版本提升 PR，打上 `v<package.version>` 标签，推送该标签，然后让 release CI 完成发布。`fetchContentRoot()` 会把 runtime content 固定到 `v<package.version>`，除非被 `AURIGA_CONTENT_REF` 覆盖。

如果用户明确把版本提升拆到后续的 pre-release PR 里，要在 PR 的风险部分写明，并保留 runtime 兼容性。这个 PR 里有意包含了针对旧标签的临时旧内容回退：如果新的模板源路径返回 404，`fetchContentRoot()` 可能会抓取重命名之前的 `AGENTS.md` / `AGENTS.en.md`，并把它写到临时 content root 里的新模板文件名下。这个回退要保留到下一个包含 `AGENTS.template.*` 的 release tag 已经发布之后。

## 验证命令

先运行最窄、但仍然有意义的一组命令，然后在 PR Ready 之前再扩大范围：

```bash
npm test
npm run test:session-instructions-loader
npm run test:git-guards
```

`npm run test:e2e` 依赖网络（约 1-2 分钟，每个安装面一个代表场景）。普通的文档、测试、注释，或者只改仓库指令时，不要默认运行它。只有当变更会影响 tarball/package 形态、`package.json` 版本或 bin 元数据、`fetchContentRoot()` / runtime content fetch、workflow/skill/plugin 的安装行为、marketplace 安装路径，或者在准备发布前，才运行它。它要求当前 HEAD 已经推送，因为它会安装 tarball，并抓取固定到分支 HEAD 的 GitHub 内容。

## 文档规则

各目录的用途和生命周期见上方受管区块的「文档规范」表，这里不重复。本仓库额外使用 `docs/runbooks/` 存放操作手册。

## 编辑指引

- 优先使用仓库里已有的模式和辅助函数，不要轻易新增抽象。
- 修改指令时，优先替换、合并或删除旧表述，尤其是针对旧模型的重复约束和过时补丁，避免只追加例外导致越写越多；保留有效边界，不为减字削弱契约。
- 除非明确只限于某一语言，否则模板源编辑要同时保持两种语言一致。
- 不要把 plugin payload 加进 `CONTENT_FILES`；plugin 的 freshness 属于 plugin marketplace 的职责。
- 编辑自有 plugin 时，先按是否包含 `hooks/hooks.json` 选择清单形态：Hook 插件暂时只保留适用的原生清单，无 Hook 插件可提供 Agent Plugins 1.0.0 根 `plugin.json`。存在根清单时，保持它与所有适用原生清单的 `name`、`version` 一致；不要把 hooks、interface 或自定义组件路径写进标准清单的闭合顶层字段。
- 不要把 auriga 自己负责的 workflow skills 再加回 `skills-lock.json` 或 `.agents/skills/`；它们通过 `auriga-workflow` plugin 发布。
- 编辑 plugin 或 skill 资产时，要同时考虑会安装这些资产的宿主。当前安装面是 Claude Code、Codex、Cursor 和 Antigravity；不要把散文或工具假设写死成某一个。可移植性检查清单见 `docs/rules/agent-portability.md`。
- 只在注释能够解释不明显的约束或历史背景时，才写简短注释。

## 沟通

默认用中文和用户沟通。日常更新保持简洁；但当工作涉及不熟悉的领域、测试策略、发布行为或跨模块契约时，要把取舍讲清楚。
