# Swift iOS 质量门禁参考

## 来源项目

本参考来自一个生产级 iOS 仓库（2026-12 快照）：业务代码放在 SwiftPM 本地包里，Xcode 工程只做应用壳和扩展。硬门禁入口是一个受影响派发器，配套检查有 `swift format`、SwiftLint、SwiftLint analyze、包边界、本地化、依赖解析、设计令牌和构建身份契约测试。下文的脚本名都是占位，按共享参考的 `tools/quality/` 命名，以目标仓库为准。

来源项目的远端规则集只要求压缩合并、代码所有者审查和处理完评审对话，没有必需状态检查。把门禁任务设为必需检查仍是推荐做法；读回实际生效规则的方法见 `../../references/github-review-and-rulesets.md`。

## 第一层：工具选型和版本策略

版本一致、不静默降级的通用原则见 `../../references/three-layer-model.md`，下表只写 iOS 侧的落点。

| 工具 | 作用 | 版本与要点 |
| --- | --- | --- |
| Swift 工具链与 Xcode | 编译、测试、SwiftPM 解析、`swift format`、iOS 平台 analyze 构建 | 最低版本的单一来源是 `Package.swift` 第一行的 `swift-tools-version`。版本检查脚本提供两种模式：`--ci-env` 把版本读出来交给 Linux 任务安装；`--exact` 在 macOS 门禁上校验编译器正好等于最低版本，因为更新的编译器会放过旧版本才报的错，形成假绿。macOS runner 用默认 Xcode，但先跑这项校验 |
| `swift format lint` | 检查 Swift 格式，适合按差异文件列表跑 | 跟随工具链；配置放 `.swift-format`，升级工具链时先跑格式脚本自测和代表性格式差异 |
| SwiftLint | 补编译器和 `swift format` 不覆盖的结构性约束 | 版本写在 lint 脚本的常量里，本机二进制、Docker 兜底镜像（`ghcr.io/realm/swiftlint:<版本>`）和持续集成下载链接三处一致；本机版本不一致时以区别于违规的退出码失败，并指向安装说明，不悄悄改用别的版本。2026-12 来源仓库在用 0.65.0，以目标仓库为准，升级前查官方发布说明 |
| SwiftLint analyze | 依赖真实编译日志，执行文件局部 analyzer 规则 | 只在 macOS 和 Xcode 环境跑，用真实 iOS 构建日志，不用宿主 `swift build`。构建目标用 `generic/platform=iOS` 加 `CODE_SIGNING_ALLOWED=NO`，模拟器目标会把两个架构各编一遍。分析范围从 SwiftPM 描述推导应用产品可达的 `Sources`，不手列。SwiftLint 对编译日志里找不到编译命令的文件会静默跳过且仍以 0 退出，所以要加覆盖率守卫：实际分析的文件数占范围的比例低于阈值就失败（来源仓库取 99%） |
| 受影响派发器 | 根据差异推导最小门禁任务，让本地 pre-push 不必全量 | 作为项目源码维护，配自测锁住路径分类、包描述解析和任务输出协议；规划器边界见 `../../references/invocation-examples.md` |
| 自写检查器 | 包边界、依赖解析、本地化、指令索引等项目规则 | 与规则同仓库版本化，改动它们属于控制面改动，触发全量；具体形状见 `concrete-rules.md` |
| 检查器预编译 | 避免 `swift <单文件脚本>` 每次重编：自测反复拉起检查器时，一个任务里同一份源码会被编译上百次 | 按目录扫描 `check-*.swift` 编成原生二进制；二进制旁留一份编译时的源码副本，副本与当前源码不一致就重编或退回解释执行，避免旧二进制跑新源码造成假绿；持续集成不缓存这批产物 |
| Agent 工具版本检查（可选） | Agent 用的 MCP 等外部工具版本漂移 | 在配置文件里固定版本，pre-push 按被推送提交里的配置校验 |
| GitHub Actions | 不可绕过的必需检查 | 动作版本以目标仓库在用的为准。来源仓库在 Linux 任务里用 `swift-actions/setup-swift` 的 `v3`（基于 Swiftly，要先导入 Swift 签名公钥，并缓存 Swiftly 的安装目录）并钉到提交号；2026-12 时 `v3` 标签与一个 beta 标签指向同一提交，采用前查官方发布说明确认是否已正式发布 |

## 第二层：规则配置概览

| 配置或检查器 | 规则摘要 |
| --- | --- |
| `.swiftlint.yml` 的 `only_rules` 与阈值 | 显式白名单，覆盖运行时安全、明显错误、Swift 并发、性能、遗留 API、lint 治理、SwiftUI 可访问性和复杂度；入口统一加 `--strict` |
| `.swiftlint.yml` 的 analyzer | 只启用文件局部规则；需要全程序视野的不启用，因为测试文件无法稳定 analyze |
| `.swiftlint.yml` 的 `custom_rules` | 用户可见字符串本地化，以及写成自定义规则的架构约定（日志入口、预览、领域层的不确定性来源等） |
| `Package.swift` 的 `swiftSettings` | 警告即错误、Swift 6 语言模式、严格内存安全，统一挂到所有目标 |
| 包边界、依赖解析、本地化、设计令牌、构建身份、指令文件 | 自写检查器或 Swift Testing 契约测试，见 `concrete-rules.md` |
| 检查器自测 | 锁住派发器、钩子、SwiftLint 规则夹具、格式、analyze、包边界、本地化、依赖解析的行为，防门禁自身漂移 |

写入或调整目标仓库规则配置前，先读 `concrete-rules.md`，不要只依赖本概览。

## 第三层：触发时机建议

| 时机 | 适合检查 | 不适合检查 |
| --- | --- | --- |
| Agent 会话启动 | 运行钩子检查器的修复模式，修复 `core.hooksPath`；规则见 `../../references/three-layer-model.md`。自测覆盖未设置、指向 git 默认目录、用户自定义路径三种情形 | 检查本身 |
| `pre-commit` | `git diff --cached --check`，空白和冲突标记 | 编译、测试、analyze |
| `pre-push` | 派发器的受影响门禁（格式、SwiftLint、包边界、本地化、依赖解析、受影响测试目标）、外部工具版本检查、增量 SwiftLint analyze（失败阻断推送） | 全包测试、模拟器回归 |
| 拉取请求持续集成 | 检查器与派发器自测、格式、SwiftLint 改动范围、依赖解析、本地化、指令索引、外部工具版本；工作流契约放进独立任务，与主门禁任务互为备份 | macOS 重型全包测试和全量 analyze |
| 合入 `main` 后 | macOS 全包测试、包边界全量 | 秒级格式检查 |
| 定时（工作日） | 不经派发器的全量 analyze，兜住跳过钩子和增量遗漏；模拟器、Maestro、截图等昂贵回归 | 每个拉取请求都必须阻塞的基础静态检查 |
| 手动触发 | 重型检查的完整复验，例如升级 Xcode、SwiftLint 或工具链之后 | 日常门禁 |

macOS 包测试容易挂死：测试步骤单独设超时，短于任务级超时，超时前先对测试进程采样留证据；用 xUnit 输出做耗时摘要时，摘要失败不能覆盖测试的退出码。

## 基于差异的本地检查

- 新分支首推的比对基准：先取上游跟踪分支的共同祖先；没有上游时沿主线回溯到第一个已在推送目标远端上的提交，这样叠加在另一个分支上的分支只检查自己的部分；都算不出才退回默认分支并打印原因。只信任推送目标远端上的提交，因为本地其他引用可能从未推送过。
- 增量 analyze 读的是工作树，范围却来自被推送提交。启动前要求被推送提交等于 `HEAD`，且 analyzer 的输入（`Sources`、包清单、lint 配置、Xcode 工程）没有未提交改动；与 analyzer 无关的文件不受这条限制。通用骨架见 `../../references/invocation-examples.md`。
- 改到门禁脚本、钩子、`Package.swift`、`.swiftlint.yml`、`.swift-format` 等控制面文件时退回全量。
- 生产源码用 `swift package describe --type json` 推导反向依赖闭包，不手写目标映射表。
- 除全量哨兵外，还有一类轻量路由：只被某一个检查或测试目标解析的文件，只派发那一项。例如指令文件派发指令索引检查，Maestro 流程派发它的校验，pbxproj、scheme、测试计划和 xcconfig 派发构建身份契约测试目标，评审工作流派发工作流契约。准入判据和“新检查的输入要接进路由”见 `../../references/invocation-examples.md`。
- 派发器至少提供四种入口：干跑打印会派发的任务、跑受影响、强制全量、只打印 analyze 选中的文件。入口名和环境变量由目标仓库定。

拉取请求工作流骨架、工作流契约任务和比对范围的取法见 `../../references/invocation-examples.md`。iOS 的 Linux 任务在安装 Swift 前先用版本检查脚本的 `--ci-env` 模式从 `swift-tools-version` 读出版本，不在工作流里手写版本号。
