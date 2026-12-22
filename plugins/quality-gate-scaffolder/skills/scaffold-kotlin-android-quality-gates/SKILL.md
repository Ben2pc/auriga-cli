---
name: scaffold-kotlin-android-quality-gates
description: 为 Kotlin Android 仓库搭建质量门禁，按检查工具、检查规则和调用时机三层组织方案，并在写入前确认。
---

# 搭建 Kotlin Android 质量门禁

当用户要为 Kotlin Android 仓库设计或搭建硬质量门禁时使用本技能。范围限定在 Android Gradle 项目，不覆盖 iOS、后端服务或 Web 前端。

本技能负责从零搭门禁和给出本栈的机制落点。为已有门禁新增或收紧单条规则时，交给 auriga-workflow 的 `rule-mechanization`（已安装时）。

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

1. 检查目标仓库里的 `AGENTS.md`、Gradle wrapper、版本目录、约定插件、`build.gradle.kts`、`settings.gradle.kts`、`.editorconfig`、Detekt、Spotless、Android Lint 配置、测试任务、已有受影响检查代码、Git 钩子、Agent 钩子配置（`.claude/settings.json`、`.codex/hooks.json`）、GitHub 工作流和 `actionlint` 配置、`CODEOWNERS`，并按 `../references/github-review-and-rulesets.md` 只读查看实际生效的分支规则。
2. 按下面三层结构形成方案。
3. 需要扩展规则或确认最新规则名时，先查 `references/concrete-rules.md` 的官方文档入口，不要只凭记忆补规则。
4. 用 `../references/gate-levels-and-template.md` 的分级表给出推荐档位和取舍，不要替用户决定档位。
5. 停在 confirmation-before-write 闸门。展示计划创建或修改的精确文件和远端设置，然后请求用户明确批准。
6. 批准后，落地最窄但有用的脚手架，运行新的本地入口，并报告仍需手工处理的 GitHub 设置。

## 第一层：检查工具

识别可执行的 Android 检查：Gradle 构建和测试任务、Spotless 加 ktlint、Detekt 及自定义规则模块、Android Lint、纯 JVM 模块的 Animal Sniffer、截图或预览检查、仓库约定规则表、受影响检查规划器，以及模块依赖边界检查。

## 第二层：检查规则

把每个工具映射到它执行的规则。拿到一条文字规则时，按它的形状选落点：

| 规则形状 | 落点 |
| --- | --- |
| 模块依赖方向 | 约定插件里的边界任务 |
| 单文件写法，不需要类型或依赖图 | 仓库约定规则表 |
| 需要语法树或类型信息的 Kotlin 写法 | Detekt 配置或自定义 Detekt 规则 |
| 文档与仓库文件的对应 | 指令文件索引检查 |
| 工作流配置 | `actionlint` 和工作流契约测试 |
| 跨文件配置契约 | 守卫测试 |
| 编译器能管的 | 改签名、去掉默认值，让误用编译不过 |

目标仓库还没有规则表时，第一步是建表，不是逐条写检查。

## 第三层：调用时机

决定检查在哪里运行：本地钩子按差异给快速反馈，Agent 会话钩子保证仓库 Git 钩子已启用，拉取请求工作流跑固定阻塞集作为权威，分支规则集约束合并，定时工作流跑阻塞集加重型集。

## 输出形态

返回简洁的脚手架方案，包含：

- 计划创建或修改的文件；
- 第一层工具表；
- 第二层规则表；
- 第三层调用时机表；
- confirmation-before-write 提示；
- 实现后的验证命令。
