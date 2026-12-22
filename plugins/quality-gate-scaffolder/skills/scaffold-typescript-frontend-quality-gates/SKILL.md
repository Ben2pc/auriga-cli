---
name: scaffold-typescript-frontend-quality-gates
description: 为 TypeScript 前端仓库搭建质量门禁，按检查工具、检查规则和调用时机三层组织方案，并在写入前确认。
---

# 搭建 TypeScript 前端质量门禁

当用户要为 TypeScript 前端仓库或前端子包设计或搭建硬质量门禁时使用本技能。范围限定在网页前端，不覆盖移动客户端或 Python 后端服务。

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

1. 检查目标仓库里的 `AGENTS.md`、包管理文件（锁文件、`pnpm-workspace.yaml`、`package.json` 的 `packageManager` 和 `engines`）、根目录和各包 `package.json` 的脚本、TypeScript 配置、lint 和格式化配置、测试配置、浏览器测试设置、GitHub 工作流、hook 脚本、Agent 钩子配置和已有门禁编排入口；先判断仓库是单包形态还是工作区多包形态。远端规则集用 `gh api` 读回，不以文档为准。
2. 按下面三层结构形成方案。
3. 如果需要扩展规则或确认最新规则名，先查 `references/concrete-rules.md` 的官方文档入口，不要只凭记忆补规则。
4. 用 `../references/gate-levels-and-template.md` 的分级表给出推荐档位和取舍，不要替用户决定档位。
5. 停在 confirmation-before-write 闸门。展示计划创建或修改的精确文件和远端设置，然后请求用户明确批准。
6. 批准后，落地最窄但有用的脚手架，运行新的本地入口，并报告仍需手工处理的 GitHub 设置。

目标仓库已有门禁、只是新增或收紧单条规则时，交给 auriga-workflow 的 `rule-mechanization`（已安装时）；本技能负责从零搭门禁，以及给出 TypeScript 前端侧的机制落点（`references/concrete-rules.md`）。

## 第一层：检查工具

识别可执行的 TypeScript 前端检查：包管理脚本中的 Biome、ESLint、`tsc`、Vitest（按运行环境拆分的项目）、浏览器测试、构建与产物核对，影响范围计算器，自写结构检查，以及保护门禁配置的配置测试。工作区形态下由根脚本统一调用 Biome，各包声明同名脚本，门禁按脚本名逐包调用。

## 第二层：检查规则

把每个工具映射到它执行的规则：格式化、类型感知 lint、复杂度与体量上限、导入方向与工作区依赖方向、严格类型、无障碍、配置漂移与检查覆盖范围、共享界面行为测试、环境变量形状、构建正确性或浏览器流程覆盖。

## 第三层：调用时机

决定检查在哪里运行：Agent 会话钩子保证仓库钩子生效，本地 hook 提供快速反馈，拉取请求工作流作为权威（构建快的部署型前端可以在这里构建受影响包并核对产物），必需检查阻塞合并，合入后的自动发布复用门禁的影响范围计算，可选浏览器工作流覆盖关键用户流程，GitHub ruleset 约束审查要求。

## 输出形态

返回简洁的脚手架方案，包含：

- 计划创建或修改的文件；
- 第一层工具表；
- 第二层规则表；
- 第三层调用时机表；
- confirmation-before-write 提示；
- 实现后的验证命令。
