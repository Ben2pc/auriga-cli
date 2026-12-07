# TypeScript 前端具体规则参考

本文件只放 TypeScript 前端的具体规则。使用技能时，先用 `platform-quality-gates.md` 判断形态、工具和触发时机；需要写入 Biome、ESLint、TypeScript、测试或门禁配置测试时，再加载本文件。下面的片段都是形状示意，路径和包名用占位符，规则名、字段名和选项以目标仓库在用版本的官方文档为准。

## 官方文档入口

需要更多规则、确认最新规则名、确认配置字段或升级版本时，先查官方文档，不要只凭模型记忆补规则。

- Biome 文档入口：https://biomejs.dev/
- Biome linter 文档：https://biomejs.dev/guides/linter/
- ESLint 文档入口：https://eslint.org/docs/latest/
- ESLint rules reference：https://eslint.org/docs/latest/rules/
- ESLint flat config 规则配置：https://eslint.org/docs/latest/use/configure/rules
- typescript-eslint 文档入口：https://typescript-eslint.io/
- typescript-eslint rules：https://typescript-eslint.io/rules/
- TypeScript TSConfig reference：https://www.typescriptlang.org/tsconfig/
- Vitest 文档入口：https://vitest.dev/
- Vitest 配置文档：https://vitest.dev/config/
- React Hooks ESLint plugin：https://react.dev/reference/eslint-plugin-react-hooks
- eslint-plugin-react-refresh 仓库：https://github.com/ArnaudBarre/eslint-plugin-react-refresh
- lint-staged 仓库：https://github.com/lint-staged/lint-staged
- pnpm 工作区：https://pnpm.io/workspaces
- Tailwind CSS 文档：https://tailwindcss.com/docs
- GitHub Actions workflow 语法：https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- GitHub ruleset 可用规则：https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets

## 先选起点

| 仓库情况 | ESLint 预设 | tsconfig | 复杂度和体量上限 |
| --- | --- | --- | --- |
| 新仓库，或代码量小、改动面小的仓库 | 直接用 `strictTypeChecked`，不带关闭清单 | 必开项加新仓库建议项 | 第一天就开 |
| 存量仓库 | `recommendedTypeChecked` 加登记过的债务清单，逐项偿还后删除 | 先开必开项，建议项逐个评估存量违规 | 先盘点超标文件，按共享参考的基线做法只拦新增 |

存量违规的处理（先清零还是记录基线）要在 confirmation-before-write 里列给用户决定，见 `../../references/landing-safety.md`。

## package scripts 规则

单包形态：

```json
{
  "scripts": {
    "lint": "biome check --error-on-warnings . && eslint <源码目录> --max-warnings 0",
    "format:check": "biome format .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  }
}
```

工作区形态：根 `lint` 写成 `biome check --error-on-warnings . && pnpm --recursive lint`，各包的 `lint` 写成 `eslint <该包源码目录...> --max-warnings 0`；根 `typecheck` 对每个工程跑 `tsc -p`，再递归调用各包自己的 `typecheck`。

规则：

- `--error-on-warnings` 和 `--max-warnings 0` 必须保留，否则 warning 会在持续集成里长期堆积。
- 门禁逐包调用时不加 `--if-present`，并用测试断言每个包都声明了门禁调用的脚本。`pnpm --recursive lint` 只要有一个包声明了脚本就不报错，漏声明的包会被静默跳过。
- lint 脚本的目标目录必须落在 ESLint 配置的 `files` 范围和 Biome 的 `files.includes` 范围内。不在范围内的目录不会报错，只会被静默跳过；用下文的覆盖范围核对锁住。

`lint-staged` 按工具拆成两组 glob：

```json
{
  "lint-staged": {
    "*.{ts,tsx,js,jsx,json,css,md}": "biome check --write --no-errors-on-unmatched",
    "*.{ts,tsx}": "eslint --fix --max-warnings 0 --no-warn-ignored"
  }
}
```

提交前钩子向 `lint-staged` 或其他工具传文件名时用空字节分隔，见 `../../references/invocation-examples.md`。

## Biome 规则

Biome 负责格式化和基础 lint，不负责类型感知规则。

```jsonc
{
  "files": { "includes": ["<各包源码目录>/**", "*.ts", "*.js"] },
  "formatter": { "enabled": true, "indentStyle": "space", "indentWidth": 2, "lineWidth": 100 },
  "javascript": {
    "formatter": { "quoteStyle": "single", "semicolons": "asNeeded", "trailingCommas": "es5" }
  },
  "css": { "parser": { "tailwindDirectives": true } }, // 只在用 Tailwind v4 时
  "linter": {
    "enabled": true,
    "rules": {
      "recommended": true,
      "correctness": { "useExhaustiveDependencies": "off", "noUnusedVariables": "off" },
      "style": { "noNonNullAssertion": "off" },
      "suspicious": { "noExplicitAny": "off" }
    }
  },
  "assist": { "actions": { "source": { "organizeImports": "off" } } }
}
```

规则所有权和取舍：

- `useExhaustiveDependencies` 交给 ESLint React hooks 插件；`noUnusedVariables` 交给 `@typescript-eslint/no-unused-vars`，以支持 `_` 前缀豁免；`noExplicitAny` 交给 `@typescript-eslint/no-explicit-any`。
- Tailwind v4 用 `css.parser.tailwindDirectives` 让解析器认识 Tailwind 指令，不要关闭 `noUnknownAtRules`，关掉会连拼错的 at 规则一起放过。
- 无障碍规则组保留。面向消费者的产品不关；只有内部工具可以整组关闭，并在门禁配置测试里写明这是产品取舍。
- `organizeImports` 关闭，避免和项目已有的导入组织策略冲突。
- Biome 2.5 的 schema 里，规则集既可以写 `"recommended": true`，也可以写 `"preset"`（`recommended`、`all`、`none`）。用哪种以目标仓库 Biome 版本的官方文档为准，`$schema` 版本跟工具版本保持一致。
- 可选：Tailwind v4 项目用 `@import "tailwindcss" source(...)` 显式限定扫描范围，避免文档里的普通英文单词被当成类名生成样式。默认扫描范围查 Tailwind 官方文档确认。

## ESLint 规则

ESLint 只承载 Biome 做不了的类型感知、React、导入方向和复杂度规则。

| 组 | 规则与配置 | 要点 |
| --- | --- | --- |
| 类型感知预设 | `strictTypeChecked` 或 `recommendedTypeChecked`，`parserOptions.projectService: true` | 起点按上文“先选起点”；存量仓库的债务清单见下文 |
| React hooks | `eslint-plugin-react-hooks` 的推荐扁平配置 | 配置名随插件版本变化，查官方文档 |
| 快速刷新 | `react-refresh/only-export-components`：`error`，`allowConstantExport: true` | 框架的路由模块要用 `allowExportNames` 放行框架约定的导出（例如 `meta`、`loader`），名单和选项行为随框架和插件版本查官方文档，并用配置求值测试核对 |
| 类型卫生 | `no-explicit-any`、`no-unused-vars`（`_` 前缀豁免）、`consistent-type-imports` 都设 `error`；`no-misused-promises` 设 `checksVoidReturn: { attributes: false }` | 直接设 `error`，不靠 `warn` 加 `--max-warnings 0` 间接阻塞 |
| 复杂度和体量 | `complexity`、`max-depth`、`max-lines`、`max-lines-per-function`、`max-params` | 起步阈值见下文；组件文件和测试文件单独一个配置块放宽一档 |
| 导入出口 | `no-restricted-imports` 的 `paths` | 只为仓库里真实存在的统一出口写限制：页面和组件不得直接导入 `<网络库>`，统一走 `<统一出口>`，例外文件只有出口本身。没有统一网络出口就不写这条 |
| 工作区依赖方向 | `no-restricted-imports` 的 `patterns`，写成共享常量 | 见下文“工作区依赖方向” |

复杂度和体量的起步阈值（2026-12 一个来源仓库的取值，按目标仓库调整）：`complexity` 12、`max-depth` 4、`max-lines` 400、`max-lines-per-function` 100、`max-params` 4；`.tsx` 组件文件把 `max-lines-per-function` 放宽到 140；测试文件放宽到 `max-lines` 500、`max-lines-per-function` 180、`complexity` 15。禁止用行内注释抑制这些规则。

`ignores` 写 `'*.config.js'`、`'*.config.ts'` 时，构建配置（例如 `vite.config.ts`）就不受 ESLint 检查，只剩格式检查和类型检查。这是一个取舍，不是无条件的默认；要么接受并在方案里说明，要么给配置文件单独一个不带类型感知的配置块。

存量仓库的债务清单只在 `recommendedTypeChecked` 起点下使用，每条写清原因和清理方向，偿还后逐项删除。常见条目：`@typescript-eslint/` 下的 `no-unsafe-assignment`、`no-unsafe-return`、`no-unsafe-member-access`、`no-unsafe-argument`、`no-unsafe-call`、`no-floating-promises`、`require-await`、`unbound-method`，以及 React hooks 插件新增的 `react-hooks/set-state-in-effect`、`react-hooks/refs`、`react-hooks/static-components`、`react-hooks/immutability`。

### 工作区依赖方向

扁平配置里，后面的配置块对同一文件设置同名规则时，会整体替换前面的值，不会合并。所以依赖方向限制要写成共享常量，每个需要追加限制的配置块展开常量再追加：

```js
const restrictedPatterns = [
  { group: ['<应用包名模式>'], message: '应用包之间不互相导入' },
  { group: ['<tools 或 ops 目录的导入说明符>'], message: '运行时代码不导入工具和运维脚本' },
];

// 共享包的配置块：展开共享常量再追加，不要只写新增的一条
{
  files: ['<共享包目录>/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [...restrictedPatterns, { group: ['<应用包名模式>'], message: '共享包不得依赖应用包' }],
    }],
  },
}
```

要点：

- `patterns` 匹配的是导入说明符，不是被导入文件的路径。所以要让包名本身能区分两类包，例如应用包名带点号、用 `@<scope>/*.*` 匹配，共享包名不带点号。
- 常见方向：共享包不得依赖应用包；应用包之间不互相导入；运行时代码不导入 `tools/`、`ops/` 这类目录；只在构建期使用的导出不许页面导入。
- 这些限制用下文的探针文件测试核对“拦什么、放什么”，不要只断言配置文本。

## TypeScript 规则

| 档位 | 选项 |
| --- | --- |
| 必开 | `strict`、`noUnusedLocals`、`noUnusedParameters`、`noFallthroughCasesInSwitch`、`isolatedModules`、`moduleResolution: "bundler"`、`noEmit`（类型检查不负责产物） |
| 新仓库建议开 | `exactOptionalPropertyTypes`、`noUncheckedIndexedAccess`、`noImplicitOverride`、`noPropertyAccessFromIndexSignature` |

工作区形态：把共享选项放进一个配置包里的基础 tsconfig，基础配置开 `composite`，各包用 `extends` 继承，`noEmit` 由各使用方自己设。框架需要先生成路由或类型声明的（例如 React Router 的类型生成命令），把生成步骤写进该包的 `typecheck` 脚本，否则持续集成上的类型检查会因为缺少生成文件而失败。

## 门禁配置测试

把门禁配置当成被测对象，放在门禁配置测试文件里（文件名随仓库），和业务测试一起跑。锁什么、不锁什么按 `../../references/three-layer-model.md` 的配置防漂移原则；每条断言先用改坏的副本证明会失败，见 `../../references/landing-safety.md`。前端常用五种写法：

| 写法 | 拦什么 | 形状 |
| --- | --- | --- |
| 配置求值 | 规则写在文件里，但被后面的配置块覆盖或没匹配到文件 | 对代表文件跑 `eslint --print-config <文件>`，解析 JSON，断言预设的严格级别、关键规则的级别、路由模块的 `allowExportNames`；tsconfig 严格选项也读解析后的值 |
| 探针文件 | 导入限制和依赖方向“看着在、实际不拦”或拦错 | 往真实目录写临时探针文件，每行一个导入，跑真实 ESLint，按行断言哪些被拦、哪些放行，结束后在 `finally` 里删除 |
| 锚定命令 | 脚本、钩子或工作流里的命令被注释掉、行尾追加 `\|\| true`、参数被放宽 | 解析 `package.json`、钩子和工作流，对整行做相等或锚定首尾的正则断言；不用 `toContain`，它在整行被注释掉或追加 `\|\| true` 后仍然通过 |
| 替身执行 | 入口脚本漏调某个包或某个 Vitest 项目 | 在临时 git 仓库里放一个记录参数的替身 `pnpm`（放在 `PATH` 最前面），真跑一次按范围模式的入口，断言调用到的 Vitest 项目和逐包脚本与配置里的集合一致 |
| 覆盖范围核对 | 源码目录落在 Biome 或 ESLint 范围之外，或被 `.gitignore` 吞掉，静默不检查 | 从各包 lint 脚本参数或目录约定枚举源码目录，每个目录取一个代表文件：`eslint --print-config` 的输出不能为空，Biome 不能报告该路径被忽略，`git check-ignore` 不能命中 |

常见断言项：统一入口和各包脚本的命令行、每个包都声明了门禁调用的脚本、生效的 ESLint 预设和 tsconfig 严格选项、导入限制的拦与放、无障碍规则的取舍、工作流里 `corepack enable` 在 `setup-node` 之前、所有源码目录都在检查范围内。

升级 Biome、ESLint、TypeScript 或 Vitest 时，先跑门禁配置测试和完整门禁；持续集成的安装和缓存写法跟随包管理器，见 `platform-quality-gates.md`。
