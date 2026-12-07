# Kotlin Android 质量门禁参考

来源示例：一个多模块 Kotlin Android 主仓库，2026-12 状态。它的形态是一个薄 shell 入口加一个可测试的 Kotlin 规划器模块，组合 Spotless、Detekt、Android Lint、Animal Sniffer、Gradle 测试、模块边界、本地化、截图预览契约和仓库约定规则表。下文的脚本名、任务名和变量名都是示例，按目标仓库命名。

远端设置按 `../../references/github-review-and-rulesets.md` 读回实际生效的规则。来源仓库强制的是拉取请求、代码所有者审查、处理完评审对话和只许压缩合并，读回的规则里没有必需状态检查；门禁任务仍按“会被设为必需”来设计触发条件。

## 第一层：工具选型和版本策略

| 工具 | 作用 | 版本与配置要点 |
| --- | --- | --- |
| Gradle wrapper | 所有构建和测试入口 | 固定用仓库 wrapper，不依赖系统 Gradle |
| 版本目录 | 构建插件、质量工具和运行时依赖的单一版本来源 | AGP、Kotlin、KSP、Spotless、ktlint、Detekt、Compose rules、Animal Sniffer 及其签名、截图插件都放 `gradle/libs.versions.toml`；改它会让全部任务缓存失效 |
| Spotless 加 ktlint | Kotlin 和 Gradle Kotlin DSL 格式化 | ktlint 规则写在 `.editorconfig`，见 `concrete-rules.md`；格式化行为升级单独评审 |
| Detekt 加 Compose rules | Kotlin 静态分析、Compose 规则、复杂度和协程风险 | 配置固定在 `config/detekt/detekt.yml`，`maxIssues: 0`；仓库专属规则放独立的自定义规则模块 |
| Android Lint | 资源、清单、API 使用、模块配置 | 跟随 AGP；在约定插件里统一 `warningsAsErrors`，“有新版本可用”类提示默认关闭，只在升级专项里打开 |
| Animal Sniffer | 纯 Kotlin/JVM 模块调用了低版本 Android 没有的 API | 这类模块没有 Android Lint 的 `NewApi` 覆盖；在纯 JVM 约定插件里统一应用，签名级别等于应用的 `minSdk`，任务进阻塞集 |
| 仓库约定规则表 | 指令文件里的单文件写法禁令 | 自写检查器，形状见 `concrete-rules.md` |
| 受影响检查规划器 | 根据差异推导 Gradle 任务和回归提示 | 作为 Kotlin 模块维护并配单元测试；shell 只负责 Git、环境变量和进程调用 |
| 截图与预览检查 | 预览注解契约、截图回归 | 预览契约进阻塞集；截图回归是候选重型检查，前提是基准图的渲染环境与运行器一致并验证过 |
| GitHub Actions 运行器 | 承载阻塞集 | JDK、Android SDK、Gradle 在工作流里显式声明；SDK 先查运行器预装、缺了才装，包列表按约定插件里的 `compileSdk` 与 `compileSdkMinor` 决定，并装 `platform-tools`；接受许可时 `yes` 会被 SIGPIPE 结束，这一步临时关掉 `pipefail` |

Animal Sniffer 的签名用 `gummy-bears` 系列里与 `minSdk` 对应的那一个（2026-12 来源仓库在用 `gummy-bears-api-29`，以目标仓库为准）；启用了核心库脱糖时选与之匹配的签名变体。插件 id `ru.vyarus.animalsniffer`，最新版本和签名坐标查官方文档。

工作流静态检查（固定版本的 `actionlint`）和指令文件索引检查见 `../../references/gate-levels-and-template.md`。

## 第二层：规则

规则清单、自写检查器的形状和自查清单都在 `concrete-rules.md`，这里不重复。

## 第三层：触发时机

| 时机 | 运行内容 | 不放什么 |
| --- | --- | --- |
| `pre-commit` | `git diff --cached --check` | Gradle 配置、Android Lint、截图 |
| `pre-push` | 规划器推导的受影响 Gradle 任务；改到设备测试、端到端测试或截图测试源码时，加入对应模块的设备测试或截图验证 | 默认不跑设备 |
| Agent 会话钩子 | 会话开始时检查并设置 `core.hooksPath`，见 `../../references/three-layer-model.md` | 检查本身 |
| 拉取请求 | 固定阻塞集：门禁脚本自测、工作流静态检查、Gradle 阻塞任务 | 重型截图和设备回归 |
| 合入默认分支后 | 需要尽快发现的打包或发布配置问题，例如 `assembleDebug` | 拉取请求已覆盖的快速检查 |
| 定时 | 阻塞集加重型集，不经规划器 | 必须阻止合并的基础规则 |

### 本地钩子

- 设备任务分两级。默认不占设备；改到设备、端到端或截图测试源码时按模块加入对应任务，先编译 APK 和跑不需要设备的检查，再交给设备调度（加锁，限定系统版本范围）。只改运行时代码时，规划器输出 `REGRESSION:` 提示，Agent 必须补跑或写明不跑的理由。
- 检查对象是待推送的提交快照，不是工作区。
- 钩子开头清掉调用方传入的范围和比较基准环境变量，不接受覆盖。
- 路径分类器判为“非运行时”的文档和 Agent 配置，它们自己的门禁（例如指令文件索引检查）在钩子里直接调用，不经分类器；放进分类链路等于永远不执行。
- 可选的推送预检：钩子跑得久、推送连接可能超时时，提供“预检”模式，在待推提交的独立检出上跑同样检查并存记录，记录绑定远端、目标分支、提交和比较基准；正式推送时核对记录，完全匹配才放行。

### 规划器

- shell 先分类路径，有 Android 相关路径时把文件列表写入临时文件，由 Kotlin 规划器推导任务。
- 规划器输出 `TASK`、`NOTE`、`SKIP`、`REGRESSION` 这类行协议，认不出的输出直接失败。
- 控制面文件（Gradle 脚本、`build-logic`、版本目录、`.editorconfig`、门禁脚本、Detekt 和 Lint 配置）改动时跑全量；未登记路径的处理见 `../../references/invocation-examples.md`。
- 规划器里的模块登记表用测试与 `settings.gradle.kts` 对账，未登记的模块直接失败；把 `settings.gradle.kts` 声明为该测试任务的输入，否则只改 settings 时测试命中缓存而不跑。
- 用 `--print-tasks` 打印各范围的任务清单，说明文档指向这个输出，不手抄任务清单。

### 持续集成

- 必需工作流不在触发层用 `paths` 或 `paths-ignore`，也不在任务内按改动范围早跳，理由见 `../../references/invocation-examples.md`；用工作流契约测试锁住这两点。拉取请求不跑受影响模式，不需要 `fetch-depth: 0`。
- 拉取请求只读 Gradle 缓存（`gradle/actions/setup-gradle` 的 `cache-read-only`），由默认分支上的定时或合入后任务回写，并用守卫测试锁住这个分工。
- 改 `build-logic`、约定插件或版本目录会让全部任务缓存失效，这类拉取请求要在持续集成上看一次冷构建通过。KSP、Kotlin 编译守护进程和 Gradle TestKit 同时运行时，标准规格运行器的内存可能不够；换大规格运行器涉及计费，由人决定。
- 定时回归跑“阻塞集加重型集”并加 `--continue`，一个任务失败不吞掉其他覆盖。两个目的：在默认分支上回写缓存；抓“两个拉取请求各自通过、合并后失败”。是否跳过和失败归因的写法见 `../../references/invocation-examples.md`。
- 模拟器冒烟测试在标准运行器上预留不出足够磁盘，来源仓库已停用；它是待验证候选，需要大规格运行器、云真机或发布前本地回归。

L3、L4 的可选项：

- detekt 和 Spotless 按模块拆分片以命中缓存时，同时加一道覆盖校验，断言各分片输入的并集等于原输入，防止新增目录不属于任何分片而漏检。
- 纯脚本契约测试多了以后，用一份清单统一派发，限并发、分日志；清单里不放 Gradle 任务，任何一项失败整体失败。

## 示例

共享的钩子和工作流骨架见 `../../references/invocation-examples.md`。Android 入口可以是这个形态：

```sh
# 查看某个范围会跑哪些 Gradle 任务
tools/quality/check-android-quality.sh --print-tasks

# 本地钩子：受影响任务
ANDROID_QUALITY_SCOPE=affected tools/quality/check-android-quality.sh

# 拉取请求：固定阻塞集
ANDROID_QUALITY_SCOPE=blocking tools/quality/check-android-quality.sh

# 定时：阻塞集加重型集
ANDROID_QUALITY_SCOPE=all tools/quality/check-android-quality.sh --continue
```
