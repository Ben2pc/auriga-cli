# Kotlin Android 具体规则参考

本文件只放 Kotlin Android 的具体规则和自写检查器的形状。工具选型和触发时机见 `platform-quality-gates.md`；规则落地的通用纪律（反例测试、存量处理、写回指令文件）见 `../../references/landing-safety.md`。下文的阈值是来源仓库的取值，作起点用，以目标仓库还完存量后的水位为准。

## 官方文档入口

需要更多规则、确认最新规则名、配置字段或升级版本时，先查官方文档，不要只凭记忆补规则。

- Gradle 用户手册：https://docs.gradle.org/
- Gradle 版本目录：https://docs.gradle.org/current/userguide/version_catalogs.html
- Android Gradle Plugin API：https://developer.android.com/reference/tools/gradle-api
- Android Gradle Plugin 发布说明：https://developer.android.com/build/releases/gradle-plugin
- Android Lint 使用文档：https://developer.android.com/studio/write/lint
- Android Lint issue 文档：https://googlesamples.github.io/android-custom-lint-rules/checks/index.md.html
- Detekt 文档入口：https://detekt.dev/docs/intro/
- Detekt 规则文档：https://detekt.dev/docs/rules/complexity/
- Detekt 扩展文档：https://detekt.dev/docs/introduction/extensions/
- Spotless Gradle 插件文档：https://github.com/diffplug/spotless/blob/main/plugin-gradle/README.md
- ktlint 文档：https://ktlint.github.io/ktlint/latest/
- Compose rules 文档：https://mrmans0n.github.io/compose-rules/latest/（Detekt 版的 Maven 坐标 `io.nlopez.compose.rules:detekt`）
- Animal Sniffer Gradle 插件：https://github.com/xvik/gradle-animalsniffer-plugin
- Android API 签名（gummy-bears）：https://github.com/open-toast/gummy-bears
- GitHub Actions 工作流语法：https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- GitHub ruleset 可用规则：https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets

## Gradle、Spotless 和 ktlint

- Kotlin 和 Java 编译警告全部按错误处理。
- Spotless 管辖 `**/*.kt` 和 `**/*.gradle.kts`，排除 `**/build/**`、`**/.gradle/**`、`**/generated/**` 和 Agent 嵌套工作树目录。
- ktlint 规则写在 `.editorconfig` 的 `[*.{kt,kts}]` 段：选定代码风格（例如 `ktlint_code_style = android_studio`）和行宽，显式启用要额外开的 `ktlint_standard_*` 规则，关闭会误伤 Composable 大写命名的 `function-naming`。具体规则名以 ktlint 文档为准。规划器把 `.editorconfig` 列为全量路径。
- 升级 AGP 或 Kotlin 至少跑质量门禁和 `assembleDebug`。

## Android Lint

- 在约定插件里统一 `warningsAsErrors = true`，不在各模块各配一份。
- `AndroidGradlePluginVersion`、`GradleDependency`、`NewerVersionAvailable`、`OldTargetApi` 这类“有新版本可用”的提示默认关闭，因为它们会在代码没改时随上游发版变红；用一个 Gradle 属性（例如 `-P<前缀>.lint.advisory=true`）在升级专项里打开。
- 按路径的例外写进模块的 `lint.xml`，每条注明原因。

## Detekt

基础配置：`build.maxIssues: 0`，`config.validation: true`，`config.warningsAsErrors: true`。

测试源集豁免用 `**/src/test*/**`、`**/src/androidTest*/**`、`**/src/screenshotTest*/**`，不用 `**/test/**`：后者按目录名匹配，会漏掉 `testDebug`、`androidTestDebug` 这类带变体后缀的源集。

| 类别 | 规则与取值 | 要点 |
| --- | --- | --- |
| 复杂度 | `CyclomaticComplexMethod` 12、`CognitiveComplexMethod` 20（排除测试源集）、`LongMethod` 80、`LongParameterList` 函数 8 构造器 10、`NestedBlockDepth` 4、`ComplexCondition` 4、`ComplexInterface` 8 | 阈值取还完存量后的水位，收紧前先还债 |
| 规模 | `LargeClass` 600，配合按物理行数的文件长度规则（见下文自定义规则） | `LargeClass` 只数类体，抓不到没有类声明的 Compose 文件 |
| 作用域函数 | `NestedScopeFunctions` 阈值 1；`NamedArguments` 超过 3 个参数时必须写参数名 | |
| 可关闭 | `TooManyFunctions`、`MagicNumber` | Compose 文件小组件多、尺寸和动画数字多，噪音高 |
| 协程 | `GlobalCoroutineUsage`、`InjectDispatcher`、`RedundantSuspendModifier`、`SleepInsteadOfDelay`、`SuspendFunWithFlowReturnType`、`SuspendFunSwallowedCancellation`、`SuspendFunWithCoroutineScopeReceiver` | 调度器从外部注入；防 `runCatching` 吞掉取消 |
| 文档 | `UndocumentedPublicClass`、`UndocumentedPublicFunction`、`UndocumentedPublicProperty` | 只对跨模块公共契约模块启用，`includes` 写目标仓库的契约模块路径（例如 `**/feature/*/api/src/main/**`）；protected 成员不强制 |
| 空块与异常 | `empty-blocks` 全开，`EmptyCatchBlock` 允许 `_`、`ignore…`、`expected…`；`NotImplementedDeclaration`、`SwallowedException`、`TooGenericExceptionCaught`、`PrintStackTrace` 等 | 测试源集可豁免过宽异常和无消息异常 |
| 潜在错误 | `ElseCaseInsteadOfExhaustiveWhen`；`LateinitUsage` 只管生产代码 | 可穷尽的 `when` 不用 `else` 吃掉新增分支 |
| 禁用调用 | `ForbiddenImport`（`android.util.Log`、`java.util` 可变集合）、`ForbiddenMethodCall`（`println`）、`ForbiddenSuppress`（`all` 这类宽泛抑制）、`ForbiddenComment`（TODO、FIXME） | 日志走项目封装，集合用 Kotlin 标准库 |
| 交给别的工具 | `MaxLineLength` 关闭 | 由 ktlint 管 |
| 命名 | `FunctionNaming` 打开，`ignoreAnnotated: [Composable]` | |

其余规则用 Detekt 默认配置，需要时查官方规则文档，不在配置里逐条复述默认值。

### Compose rules

建议打开：`ComposableAnnotationNaming`、`ComposableNaming`、`ComposableParamOrder`、`CompositionLocalAllowlist`、`CompositionLocalNaming`、`ContentEmitterReturningValues`、`ContentTrailingLambda`、`ContentSlotReused`、`DefaultsVisibility`、`LambdaParameterEventTrailing`、`LambdaParameterInRestartableEffect`、`ModifierClickableOrder`、`ModifierComposed`、`ModifierMissing`、`ModifierNaming`、`ModifierNotUsedAtRoot`、`ModifierReused`、`ModifierWithoutDefault`、`MultipleEmitters`、`MutableParams`、`MutableStateAutoboxing`、`MutableStateParam`、`ParameterNaming`、`PreviewAnnotationNaming`、`PreviewPublic`（截图测试入口可豁免）、`RememberMissing`、`RememberContentMissing`、`UnstableCollections`、`ViewModelForwarding`、`ViewModelInjection`。它们分别管 Composable 命名与参数顺序、内容槽、`Modifier` 用法、状态与稳定性、`ViewModel` 只在路由或屏幕边界注入。

可以暂缓：`Material2`（项目以 Material3 为主时）、`PreviewNaming`（已有截图入口命名约定时）。

### 自定义 Detekt 规则

- 放独立 Gradle 模块，经根构建的 `detektPlugins(project(":<rules-module>"))` 接入。
- 配一条注册测试，断言规则集提供者注册了每条规则。
- `config.excludes` 只放行自定义规则集的子键，不放行整个规则集：注册失效时配置校验让构建失败，规则集不会静默消失。
- 可选例子：按物理行数的文件长度规则，生产文件和测试文件分别设阈值（来源仓库 600 和 1200），补 `LargeClass` 的盲区。

## 仓库约定规则表

把指令文件里只能靠自觉的单文件写法禁令落成一张文本匹配规则表，是机制化里性价比最高的一类。

- 只收不需要类型或依赖图的单文件规则；需要语法树的放 Detekt，模块依赖方向放边界任务。
- 匹配前按文件类型生成内容视图：Kotlin 去掉注释和字符串内容，XML 和 TOML 去掉注释，shell 脚本用原文。
- 每条规则包含作用范围（文件通配）、模式、失败信息（写明该怎么改）、`allowedFiles` 例外。
- 新增规则先写会被拦下的反例测试，每个例外配一条放行测试。
- 盲区写在表头：星号导入、全限定调用不会命中，它只拦误用，不能当安全控制。不能接受绕过的架构边界用下文的包边界检查。
- 放在 `tools/quality` 下的 Kotlin 模块里，由门禁入口调用。

Android 通用候选：

| 拦什么 | 作用范围 |
| --- | --- |
| 模块脚本直接应用 `com.android.*` 插件，不走约定插件 | 模块 `build.gradle.kts` |
| 模块脚本覆盖 `compileSdk`、`minSdk`、`jvmTarget` | 模块 `build.gradle.kts` |
| 模块脚本写死依赖坐标，不走版本目录 | 模块 `build.gradle.kts` |
| 版本目录里的动态或范围版本 | `gradle/libs.versions.toml` |
| 发布清单新增 Activity 或放宽明文流量 | `src/main/AndroidManifest.xml` |
| `collectAsState`，应改用 `collectAsStateWithLifecycle` | Kotlin 源码 |
| `assertTrue(true)` 这类占位测试 | 测试源集 |
| 本机绝对路径（覆盖 macOS、Linux、Windows 三种写法） | 脚本和配置 |

## 自写检查器的作用范围自查

自写检查器自身的缺陷几乎都是范围写错。交付前逐条确认：

- 每条规则列出“应该看哪些文件”，逐个目录确认真的被遍历到。
- 每个前缀或模式写一个“父级或等价写法”的违规夹具，例如模块前缀匹配要覆盖父模块本身。
- 跳过构建产物目录时，给同名的源码目录开白名单（源码里叫 `build` 的包不是产物）。
- 跳过 Agent 嵌套工作树目录。
- 禁令只查 `src/main` 时，确认随内部包出厂的其他源集是否也要查。

## 项目自定义 Gradle 门禁

放在约定插件或 `tools/quality` 下，配单元测试。任务名是示例。

| 门禁 | 拦什么 | 要点 |
| --- | --- | --- |
| `checkModuleBoundaries` | 模块依赖方向违规 | 在约定插件里读依赖图；前缀匹配要覆盖父模块 |
| `checkAndroidLocalization` | 字符串资源缺语言、语言目录不完整 | |
| `checkScreenshotPreviewContract` | 截图预览缺注解、不用固定的基准语言 | |
| 包边界检查（可选） | 不能接受绕过的架构边界 | 禁用包前缀同时按导入和源码里的全限定名匹配，注释和字符串不参与；迁移期存量按“文件—符号”精确冻结，删除旧依赖不失败，新增或扩大例外失败 |
| 工作流契约测试 | 必需工作流加了 `paths`、`paths-ignore` 或任务内早跳；拉取请求回写缓存 | 解析工作流文件断言，用改坏的副本证明会失败 |
| 规划器测试 | 路径到任务的映射错误、模块漏登记 | 与 `settings.gradle.kts` 对账，见 `platform-quality-gates.md` |
