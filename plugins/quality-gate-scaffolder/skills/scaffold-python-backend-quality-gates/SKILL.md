---
name: scaffold-python-backend-quality-gates
description: 为 Python 后端仓库搭建质量门禁，按检查工具、检查规则和调用时机三层组织方案，并在写入前确认。
---

# 搭建 Python 后端质量门禁

当用户要为 Python 后端仓库或后端子包设计或搭建硬质量门禁时使用本技能。范围限定在 Python 后端服务，不覆盖移动客户端或 Web 前端。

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

1. 检查目标仓库里的 `AGENTS.md`、`pyproject.toml` 与 `uv.lock`（或其他包管理文件）、测试配置和目录分层、导入边界配置、已有静态测试、GitHub 工作流、Git 钩子与 Agent 钩子配置、部署和发布工作流，以及已有门禁编排入口。
2. 按下面三层结构形成方案。
3. 如果需要扩展规则或确认最新规则名、配置字段和版本，先查 `references/concrete-rules.md` 的官方文档入口，不要只凭记忆补规则。
4. 用 `../references/gate-levels-and-template.md` 的分级表给出推荐档位和取舍，不要替用户决定档位。
5. 停在 confirmation-before-write 闸门。展示计划创建或修改的精确文件和远端设置，然后请求用户明确批准。
6. 批准后，落地最窄但有用的脚手架，运行新的本地入口，并报告仍需手工处理的 GitHub 设置。

为已有门禁新增或收紧单条规则时，交给 auriga-workflow 的 `rule-mechanization`（已安装时）；本技能负责从零搭门禁，并给出本栈的机制落点（`references/concrete-rules.md` 的“规则形状与机制”）。

## 第一层：检查工具

识别可执行的 Python 后端检查：锁文件漂移检查、Ruff（静态检查与格式化）、Mypy、Import Linter、接口产物漂移检查（例如导出的 OpenAPI）、pytest 及其并行和数据库容器插件、按所有权放置的 pytest 静态测试，以及统一入口和受影响范围规划器。

## 第二层：检查规则

把每个工具映射到它执行的规则：代码风格、代码规模（复杂度、语句数、文件行数、禁止行内抑制）、类型基线、导入边界、依赖上界、生效配置防漂移、测试分层与默认无网络、项目自有规则（例如日志契约、迁移只增、路由依赖约束）和部署不变量。

## 第三层：调用时机

决定检查在哪里运行：`pre-commit` 只查暂存的 Python 文件，`pre-push` 跑受影响门禁，Agent 会话钩子保证 Git 钩子生效，拉取请求工作流作为权威并设为必需检查，每日定时全量兜住漏登记，较高档位再加合入后的质量证明和发布前核验。

## 输出形态

返回简洁的脚手架方案，包含：

- 计划创建或修改的文件；
- 第一层工具表；
- 第二层规则表；
- 第三层调用时机表；
- confirmation-before-write 提示；
- 实现后的验证命令。
