---
name: scaffold-swift-ios-quality-gates
description: 为 Swift iOS 仓库搭建质量门禁，按检查工具、检查规则和调用时机三层组织方案，并在写入前确认。
---

# 搭建 Swift iOS 质量门禁

当用户要为纯 Swift iOS 仓库设计或搭建硬质量门禁时使用本技能。范围限定在 Swift 和 Apple 平台工具链，不覆盖 Kotlin Multiplatform、React Native、Flutter 或后端服务。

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

1. 检查目标仓库里的 `AGENTS.md`、包管理脚本、Xcode project 或 workspace、Swift Package Manager 文件、GitHub 工作流、hook、Agent 钩子配置，以及已有 lint 或测试配置；远端规则集用 `gh api` 读回，不以文档为准。
2. 按下面三层结构形成方案。
3. 如果需要扩展规则或确认最新规则名，先查 `references/concrete-rules.md` 的官方文档入口，不要只凭记忆补规则。
4. 用 `../references/gate-levels-and-template.md` 的分级表给出推荐档位和取舍，不要替用户决定档位。
5. 停在 confirmation-before-write 闸门。展示计划创建或修改的精确文件和远端设置，然后请求用户明确批准。
6. 批准后，落地最窄但有用的脚手架，运行新的本地入口，并报告仍需手工处理的 GitHub 设置。

目标仓库已有门禁、只是新增或收紧单条规则时，交给 auriga-workflow 的 `rule-mechanization`（已安装时）；本技能负责从零搭门禁，以及给出 Swift iOS 侧的机制落点（`references/concrete-rules.md`）。

## 第一层：检查工具

识别可执行的 Swift iOS 检查：编译器设置、构建、测试、`swift format`、SwiftLint、SwiftLint analyze、工具链和外部工具版本检查、受影响派发器，以及包边界、依赖解析、本地化、设计令牌、构建身份等自写检查器或契约测试。

## 第二层：检查规则

把每个工具映射到它执行的规则：代码风格、静态分析、写成 SwiftLint 自定义规则的架构约定、模块与第三方导入边界、本地化完整性、设计令牌生成漂移、依赖版本与锁文件、Xcode 工程的构建身份。

## 第三层：调用时机

决定检查在哪里运行：Agent 会话钩子保证仓库钩子生效，本地 hook 提供快速反馈（含增量 analyze），拉取请求工作流作为权威，必需检查阻塞合并，合入后与定时工作流承载全包测试、全量 analyze 和昂贵回归，GitHub ruleset 约束审查要求。

## 输出形态

返回简洁的脚手架方案，包含：

- 计划创建或修改的文件；
- 第一层工具表；
- 第二层规则表；
- 第三层调用时机表；
- confirmation-before-write 提示；
- 实现后的验证命令。
