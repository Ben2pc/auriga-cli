# Swift iOS 具体规则参考

本文件只放 Swift iOS 的具体规则和机制落点。使用技能时，先用 `platform-quality-gates.md` 判断工具和触发时机；需要写入 `.swiftlint.yml`、`Package.swift`、检查器或契约测试时，再加载本文件。单条规则的通用落地清单（先证明拦得住、存量、等价写法、不误报、一定会运行）见 auriga-workflow 的 `rule-mechanization` 第 5 步，这里只写 iOS 侧放在哪、怎么写、怎么自测。

## 官方文档入口

需要更多规则、确认最新规则名、确认配置字段或升级版本时，先查官方文档，不要只凭模型记忆补规则。

- SwiftLint 仓库：https://github.com/realm/SwiftLint
- SwiftLint 规则目录：https://realm.github.io/SwiftLint/rule-directory.html
- SwiftLint 规则源码说明：https://github.com/realm/SwiftLint/blob/main/Rules.md
- swift-format 仓库：https://github.com/swiftlang/swift-format
- swift-format 配置文档：https://github.com/swiftlang/swift-format/blob/main/Documentation/Configuration.md
- swift-format 规则文档：https://github.com/swiftlang/swift-format/blob/main/Documentation/RuleDocumentation.md
- Swift Package Manager 文档：https://docs.swift.org/latest/documentation/packagemanagerdocs/
- Xcode 构建系统文档：https://developer.apple.com/documentation/xcode/build-system
- GitHub Actions workflow 语法：https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- GitHub ruleset 可用规则：https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets

## SwiftLint 规则清单

建议使用 `only_rules` 显式列白名单，不依赖 SwiftLint 默认规则集。规则按“为什么开”分组，升级 SwiftLint 时逐组 review。

采纳门槛：优先选在目标仓库上零违例或能很快清零的规则；会逼出大量 `// swiftlint:disable` 的规则是负收益，不开。评估后不采纳的规则连同理由记进目标仓库的一张“有意不采纳”表，避免下次升级时重复调查。

运行时安全：

- `block_based_kvo`：避免旧式 KVO block 生命周期问题。
- `class_delegate_protocol`：delegate 协议应限制 class，以支持弱引用。
- `discarded_notification_center_observer`：防观察者 token 被丢弃。
- `discouraged_direct_init`：拦截不应直接初始化的 Foundation 类型。
- `dynamic_inline`：避免 `dynamic` 和 `@inline(__always)` 组合破坏语义。
- `fatal_error_message`：崩溃点必须带可定位 message。
- `force_cast`、`force_try`、`force_unwrapping`：阻断高风险逃生口；`force_unwrapping` 建议 `severity: error`。
- `implicitly_unwrapped_optional`：阻断隐式解包可选，建议 `severity: error`。
- `ns_number_init_as_function_reference`、`nsobject_prefer_isequal`：拦截 Objective-C 桥接老坑。
- `unowned_variable_capture`：避免闭包捕获释放后的对象。
- `weak_delegate`：delegate 默认弱引用。

明显错误：

- `compiler_protocol_init`、`duplicate_conditions`、`duplicated_key_in_dictionary_literal`、`identical_operands`。
- `lower_acl_than_parent`：避免父级可见但成员不可达。
- `non_optional_string_data_conversion`、`optional_data_string_conversion`：拦截 Data/String 转换误用。
- `raw_value_for_camel_cased_codable_enum`、`redundant_string_enum_value`：枚举序列化值要明确。
- `return_value_from_void_function`、`self_in_property_initialization`。
- `unavailable_condition`、`unavailable_function`。
- `no_empty_block`、`unneeded_break_in_switch`、`unneeded_escaping`、`unneeded_override`、`unneeded_throws_rethrows`。
- `unused_closure_parameter`、`unused_control_flow_label`、`unused_enumerated`、`unused_parameter`、`unused_setter_value`。

Swift 并发：

- `async_without_await`：`async` 函数内部没有挂起点时通常不该是异步 API。
- `redundant_sendable`：去掉冗余 `Sendable` 标注。
- `unhandled_throwing_task`：阻断未处理错误的 throwing task。

Swift 惯用法、可维护性和性能：

- `function_default_parameter_at_end`：带默认值的参数放在参数列表末尾，调用处省略参数时不易错位。
- `static_over_final_class`：类型级成员用 `static`，避免历史写法回流。
- `contains_over_filter_count`、`contains_over_filter_is_empty`、`contains_over_first_not_nil`：避免为了判断存在性做多余遍历。
- `empty_count`、`empty_string`：使用更直接的空判断。
- `first_where`、`last_where`：使用标准库表达意图。
- `flatmap_over_map_reduce`、`reduce_into`、`sorted_first_last`：减少不必要中间集合和排序成本。

遗留 API 和治理：

- `legacy_hashing`、`legacy_random`：防旧 API 回流。
- `blanket_disable_command`：禁止宽泛 disable。
- `expiring_todo`：带日期 TODO 到期后阻断；日期格式建议 `yyyy-MM-dd`。
- `inclusive_language`：拦截排他性术语。
- `invalid_swiftlint_command`、`superfluous_disable_command`：防 disable 注释失效或冗余。

SwiftUI 和可访问性：

- `accessibility_label_for_image`：图片需要可访问性标签或明确隐藏。
- `accessibility_trait_for_button`：按钮语义要正确。
- `private_swiftui_state`：`@State` 不应暴露为外部 API。

## 阈值规则

lint 入口统一加 `--strict`，警告即失败，所以阈值里的 warning 才是实际的阻断线；error 只在不加 `--strict` 的调用里生效。

| 规则 | warning | error | 说明 |
| --- | --- | --- | --- |
| `cyclomatic_complexity` | 12 | 20 | 单函数分支路径数量 |
| `function_body_length` | 80 | 140 | 单函数体行数 |
| `closure_body_length` | 40 | 80 | 单闭包体行数 |
| `file_length` | 600 | 700 | 文件总长度；建议 `ignore_comment_only_lines: true` |
| `type_body_length` | 400 | 500 | 单类型体行数 |
| `nesting.type_level` | 3 | 3 | 类型嵌套层级 |
| `nesting.function_level` | 4 | 6 | 函数内部嵌套层级 |

## Analyzer 规则

`swiftlint analyze` 依赖真实编译日志，只放文件局部规则：

- `capture_variable`：防闭包捕获变量导致并发或生命周期问题。
- `unused_import`：删除死 import，但必须集中维护误报白名单。

不要默认开启需要全程序视野的 analyzer 规则。Swift Testing 测试文件在宏展开时可能无法稳定进入 analyze，真正引用大量在测试中的代码会被误报为未使用。

`unused_import.always_keep_imports` 只放已在干净的 iOS 编译日志上确认误报的模块，删掉它们的导入会编译失败；不要预防性地加 `SwiftUI`、`Foundation`：

- `OSLog`：结构化日志插值可能让 analyzer 看不到使用。
- `AVFoundation`：CoreMedia 符号经模块透传时可能被误判。
- `CoreGraphics`：直接使用 `CGFloat`、`CGSize` 等类型时仍可能被判为未使用。

analyzer 的构建平台、分析范围和覆盖率守卫见 `platform-quality-gates.md`。

## SwiftLint 自定义规则

能用单文件文本模式判定的约定，写成 `.swiftlint.yml` 的 `custom_rules`，`severity: error`。三个字段决定误报率，2026-12 来源仓库在用的 SwiftLint 0.65.0 都支持，其他版本先查官方文档确认：

- `match_kinds`：只在指定语法类别（例如标识符）上匹配；
- `excluded_match_kinds`：排除注释和字符串，让文档注释和日志文案里提到被禁的名字不触发；
- `capture_group`：只把正则里的关键片段报告为违规位置。

`included` 和 `excluded` 是对文件路径的正则匹配，会匹配绝对路径中的任何位置。仓库放在同名上级目录下时，未锚定的模式会把测试目录也匹配进来，所以一律写成 `(?:^|/)` 开头、`\.swift$` 结尾。

### 本地化规则

本地化是用户可见质量门禁，只纳入生产源码，排除测试和调试工具目标。一条示例，路径是占位：

```yaml
custom_rules:
  localized_swiftui_literal:
    included:
      - "(?:^|/)<包目录>/Sources/.*\\.swift$"
      - "(?:^|/)<App 目标目录>/.*\\.swift$"
    excluded:
      - "(?:^|/)<调试工具目标目录>/.*\\.swift$"
    regex: '\b(?:Text|Label|Button|Picker)\s*\(\s*"[^"]+"'
    message: "User-visible SwiftUI strings must use String(localized:defaultValue:table:bundle:)."
    severity: error
```

同组规则共用 `included` 和 `excluded`，只换正则：

| 规则 | 拦的写法 |
| --- | --- |
| `localized_swiftui_literal` | `Text`、`Label`、`Button`、`Picker` 的第一个参数是字符串字面量 |
| `localized_view_modifier_literal` | `.navigationTitle`、`.accessibilityLabel`、`.accessibilityHint`、`.alert` 的参数是字符串字面量 |
| `localized_display_model_literal` | 展示模型的文案属性（`title`、`subtitle`、`message`、`displayName` 等，字段名按目标仓库取）用字符串字面量赋值 |
| `localized_display_argument_literal` | 同一组字段名作为调用参数时传字符串字面量 |

### 架构约定规则

目标仓库指令里写明、又能按文本判定的架构约定，也落成自定义规则。下面是候选形状，默认都不开，只有目标仓库原文已有对应约定时才加：

| 规则形状 | 为什么拦 |
| --- | --- |
| 统一日志入口之外禁用 `print`、`NSLog`、`os_log` | 日志绕过统一的级别、隐私标注和采集 |
| `#Preview` 必须包在 `#if DEBUG` 内 | 预览代码和假数据不进正式包 |
| 禁用 `.id(UUID())` | 每次求值都产生新身份，SwiftUI 重建视图并丢掉状态 |
| 领域层禁用 `Date()`、`UUID()`、`.random(` | 时间和随机性要从外部注入，否则领域逻辑测不稳定 |
| 只用 Swift Testing 的包内测试禁用 `import XCTest` | 防止两套测试框架混用 |
| 功能层的 `accessibilityIdentifier` 不写字面量 | 标识集中定义，UI 自动化引用的名字不会散落和拼错 |
| 直接使用具名字体，绕过设计系统的字体入口 | 字体只经设计令牌生成的入口取用 |

### 自定义规则的自测

自测放在门禁目录的脚本自测里：在临时目录建一个最小仓库，复制真实的 `.swiftlint.yml`，用与门禁同版本的 `swiftlint` 跑夹具。

- 一组允许写法的夹具整体零命中，其中必须包含“注释和字符串里提到被禁的名字”；
- 每条规则一个违规夹具，按规则名统计输出里的违规次数并断言（来源仓库用 `grep -c "<规则名> Violation"`），不断言行号；
- 夹具路径要落在规则的 `included` 范围内，否则零命中只说明没扫到。

## 编译器设置

`Package.swift` 里定义一份 `swiftSettings`，挂到所有目标：警告即错误、Swift 6 语言模式、严格内存安全。这是成本最低的一层门禁，错误写法直接编译不过。`treatAllWarnings(as:)`、`strictMemorySafety()` 需要的最低 `swift-tools-version` 查 SwiftPM 官方文档确认。

## 项目自写检查器和契约测试

这些规则不适合只靠 SwiftLint 表达，写成门禁目录下的 `check-*.swift` 检查器，或 Swift Testing 契约测试，每个都配自测：

| 门禁 | 拦什么 | 要点 |
| --- | --- | --- |
| 包边界检查器 | 目标之间的依赖方向违规、第三方 SDK 在适配层之外被导入 | 从 `swift package describe --type json` 推导目标和依赖，不手写映射表。导入识别要接受任意个 `@属性(...)`、访问级别和 `import struct`、`import func` 等种类，否则 `@preconcurrency @unsafe import <SDK>` 这类写法整行被跳过，限制就被绕过。第三方 SDK 按目录写允许表，具名例外单列；宿主应用与扩展共用的目标设零依赖约束；测试目标名与目录布局要和派发器的识别条件一致 |
| 依赖解析检查器 | 依赖版本漂移 | 直接第三方依赖用精确版本；包内和 `.xcworkspace` 内两份 `Package.resolved` 保持同步，这是 iOS 仓库常见的漂移点 |
| 本地化检查器 | 源码与 `.xcstrings` 不一致、翻译不完整 | 源码引用、key、默认值和表名一致；目标语言条目只接受 `needs_review` 和 `translated` 两种状态；占位符与源语言一致；复数类别完整；跨目标完全相同的条目集中到一个共享目标 |
| 设计令牌 | 生成代码与令牌源不一致、绕过设计系统 | 有令牌生成链路时必做生成漂移检查：从令牌快照重新生成 Swift 代码并比对哈希。绕过设计系统入口的具名 API（例如具名字体）按需用自定义规则拦。颜色、间距字面量的拦截未经验证，只作可选项 |
| 构建身份契约测试 | `project.pbxproj`、共享 scheme、测试计划、xcconfig 被改坏 | 这些文件没有现成检查器能解析，用 Swift Testing 读取它们，断言各构建配置的身份矩阵、scheme 指向的目标、正式产品与内部工具产品的链接边界。派发器把这几类文件路由到该测试目标，不退回全量 |
| 目标目录内的指令文件 | SwiftPM 目标目录里的 `AGENTS.md`、`CLAUDE.md` 没列进该目标的 `exclude` | 用契约测试对照包清单校验。新增指令文件不改 `Package.swift`，不会命中全量哨兵，派发器要单独把目标目录内的指令文件路由到这项测试 |
| 指令索引检查 | 指令文件引用失效、索引缺行 | 跨技术栈通用，见 `../../references/gate-levels-and-template.md` |
| 受影响派发器 | 本地漏跑或多跑 | 根据差异输出格式、lint、包边界和测试目标任务；路由本身写自测，见 `platform-quality-gates.md` |
