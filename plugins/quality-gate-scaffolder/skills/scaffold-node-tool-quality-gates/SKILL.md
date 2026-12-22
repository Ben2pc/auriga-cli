---
name: scaffold-node-tool-quality-gates
description: 为 Node.js 命令行工具、本地守护进程、MCP 服务或轻量 JavaScript/TypeScript 工具仓库搭建质量门禁，按检查工具、检查规则和调用时机三层组织方案，并在写入前确认。
---

# 搭建 Node 工具质量门禁

当用户要为 Node.js 命令行工具、本地守护进程、MCP 服务、发布到 npm 的工具包、随仓库发布 Agent 插件、技能或钩子的 Node 仓库，或轻量 JavaScript/TypeScript 工具仓库设计或搭建硬质量门禁时使用本技能。范围不包括网页前端框架的浏览器体验门禁；网页前端使用 `scaffold-typescript-frontend-quality-gates`。

## 参考材料

形成方案前先读：

- `../references/three-layer-model.md`
- `../references/landing-safety.md`
- `../references/github-review-and-rulesets.md`
- `../references/gate-levels-and-template.md`
- `references/platform-quality-gates.md`

用到时再读：

- `../references/invocation-examples.md`：编写钩子、本地入口或 GitHub 工作流时
- `references/concrete-rules.md`：填写检查规则、确认规则名，或写入检查器和工具配置时

这些路径都以本技能的 `SKILL.md` 所在目录为锚点。

## 流程

1. 检查目标仓库里的 `AGENTS.md`、`package.json`（`bin`、`files`、`engines`、脚本）、锁文件、命令行入口、测试配置、lint 或 `tsconfig`、GitHub 工作流（含发布工作流）、git 钩子和已有门禁入口；随仓库发布插件时，再看 `.claude-plugin/`、`.codex-plugin/`、市场清单和 `hooks/hooks.json`。远端规则集用 `gh api` 读回，不以文档为准。
2. 按下面三层结构形成方案。
3. 如果需要扩展规则，或确认最新规则名、命令参数和版本下限，先查 `references/concrete-rules.md` 的官方文档入口，不要只凭记忆补规则。
4. 用 `../references/gate-levels-and-template.md` 的分级表给出推荐档位和取舍，不要替用户决定档位。
5. 停在 confirmation-before-write 闸门。展示计划创建或修改的精确文件和远端设置，然后请求用户明确批准。
6. 批准后，落地最窄但有用的脚手架，运行新的本地入口，读回远端规则确认必需检查确实存在，并报告仍需手工处理的 GitHub 设置。

为已有门禁新增或收紧单条规则时，交给 auriga-workflow 的 `rule-mechanization`（已安装时）；本技能负责从零搭门禁，并给出 Node 工具侧的机制落点（`references/concrete-rules.md`）。

## 第一层：检查工具

识别可执行的 Node 工具检查：统一入口 `npm run quality` 下的语法检查或 `tsc` 构建、`node --test` 原生测试、ESLint、经 `bin` 符号链接调用的命令行冒烟、打包后解包断言的发布包内容测试、以子进程运行的钩子与随包脚本测试、插件载荷契约，以及保护运行时边界的项目专属测试。

## 第二层：检查规则

把每个工具映射到它执行的规则：所有测试都能从统一入口到达、门禁覆盖所有交付到用户机器上的脚本、Node 版本兼容、命令行参数与退出码、版本号单一来源、运行时只读取随包发布的路径、敏感值不泄露、默认测试不碰真实外部服务、依赖锁定、插件清单版本一致，以及只锁外部契约的配置防漂移。

## 第三层：调用时机

决定检查在哪里运行：本地 git 钩子可选，不装时在 `AGENTS.md` 写“改了什么跑什么”；拉取请求和推送到 `main` 都跑统一入口并设为必需检查；合入后做安装冒烟，定时跑依赖审计和外部服务巡检；发布流程复用同一入口，并固定 npm 主版本。

## 输出形态

返回简洁的脚手架方案，包含：

- 计划创建或修改的文件；
- 第一层工具表；
- 第二层规则表；
- 第三层调用时机表；
- confirmation-before-write 提示；
- 实现后的验证命令，含远端规则的读回命令。
