# Node 工具具体规则参考

本文件只放 Node 工具、命令行、本地守护进程、MCP 服务和随仓库发布 Agent 插件的 Node 仓库的具体规则。使用技能时，先用 `platform-quality-gates.md` 判断工具和触发时机；需要写入 `package.json`、测试或 GitHub 工作流时，再加载本文件。跨技术栈的落地清单（反例、放行测试、存量基线、检查器自测）见 `../../references/landing-safety.md`，这里不重复。

## 官方文档入口

需要更多规则、确认最新命令参数、配置字段或版本下限时，先查官方文档，不要只凭模型记忆补规则。

- Node.js 文档入口：https://nodejs.org/api/
- Node.js 命令行参数：https://nodejs.org/api/cli.html
- Node.js test runner：https://nodejs.org/api/test.html
- Node.js packages 文档：https://nodejs.org/api/packages.html
- Node.js process 文档：https://nodejs.org/api/process.html
- npm `package.json` 文档：https://docs.npmjs.com/files/package.json/
- npm scripts 文档：https://docs.npmjs.com/cli/using-npm/scripts/
- npm run 文档：https://docs.npmjs.com/cli/v11/commands/npm-run/
- npm ci 文档：https://docs.npmjs.com/cli/v11/commands/npm-ci/
- npm pack 文档：https://docs.npmjs.com/cli/v11/commands/npm-pack/
- npm trusted publishers：https://docs.npmjs.com/trusted-publishers/
- npm provenance 文档：https://docs.npmjs.com/generating-provenance-statements/
- ESLint 规则文档：https://eslint.org/docs/latest/rules/
- ESLint 规则配置文档：https://eslint.org/docs/latest/use/configure/rules
- typescript-eslint 规则文档：https://typescript-eslint.io/rules/
- TypeScript `tsconfig` 文档：https://www.typescriptlang.org/tsconfig
- GitHub Actions workflow 语法：https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- GitHub Actions checkout：https://github.com/actions/checkout
- GitHub Actions setup-node：https://github.com/actions/setup-node
- GitHub 发布 Node.js 包：https://docs.github.com/en/actions/tutorials/publish-packages/publish-nodejs-packages
- GitHub CLI `gh release create`：https://cli.github.com/manual/gh_release_create
- GitHub ruleset 可用规则：https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets

## package scripts 规则

纯 JavaScript Node 工具的最低脚本形态：

```json
{
  "scripts": {
    "build": "find src <shipped-scripts-dir> \\( -name '*.js' -o -name '*.mjs' \\) -print0 | xargs -0 -n1 node --check",
    "lint": "eslint .",
    "test": "node --test",
    "quality": "npm run build && npm run lint && npm test"
  }
}
```

规则：

- `build` 和 `lint` 覆盖所有会交付到用户机器上的脚本目录（`src`、随插件发布的脚本、钩子），不要只写 `src`。只有 TypeScript 编译、没有 ESLint 的仓库，`tsconfig` 之外的 `.mjs` 脚本要单独接进 `node --check`，否则只剩子进程测试兜底。
- `test` 用 `node --test` 的默认发现规则或通配符，不手工维护测试文件清单。入口之外单独挂的测试脚本（例如 `test:<something>`）不会被持续集成跑到；不用 `node:test` 的测试脚本也要串进 `quality`。仓库已有手写清单时，加一条契约：列出 `tests/` 下所有测试文件，断言每个都能从 `quality` 到达。
- 纯 JavaScript 仓库不提供 `typecheck` 别名；用一个叫 `typecheck` 的脚本跑语法检查，会让人以为有类型检查。
- 生产级单包工具提供 `quality`，本地、持续集成和发布都只调它；没有 `quality` 时，工作流才展开执行底层命令。
- `npm ci` 依赖已提交的锁文件。目标仓库没有 `package-lock.json` 时，先让用户决定是否生成；零依赖草稿可以暂时跳过安装步骤，但不能把这种形态推荐为长期必需检查。

## 命令行入口规则

发布型命令行至少保护这些点：

| 拦什么 | 测法 |
| --- | --- |
| `bin` 指向不存在的文件、丢了 shebang | 读 `package.json` 的 `bin`，断言每个入口文件存在且第一行是 `#!/usr/bin/env node` |
| 经 npm 安装后命令行什么都不做 | 在 `mkdtemp` 目录建一个指向 `<bin-entry>` 的符号链接，通过它执行 `--version` 或 `--help`，断言退出码为 0 且有输出。入口里“当前模块是否被直接执行”的判断在符号链接路径下容易失效，直接 `node <bin-entry>` 测不出来 |
| 版本号出现两个来源 | `--version` 输出、MCP 握手里的服务版本都从 `package.json` 读取，测试断言两者相等 |
| 离线路径坏掉 | 至少一个不需要网络和凭证的命令有端到端测试，例如 `--version`、`--help` 或一个只读本地状态的子命令 |
| 错误输入的退出码 | 未知命令、缺少必填参数、非法数字参数各有失败测试，断言非零退出码和错误信息 |
| 长运行命令挂住测试 | 用依赖注入或测试替身代替真实长连接 |

## 原生测试规则

`node --test` 适合保护 Node 工具的核心行为：

- 参数解析和默认值；环境变量解析，以及显式参数覆盖环境变量的优先级。
- HTTP、本地守护进程或 MCP 协议边界。
- 异步命令的退出码、错误传播和资源释放。
- 本地文件或标准输入输出协议。
- 长连接、网络和外部 SDK 调用使用测试替身，不在默认测试里触达真实服务。
- 需要 Node 的 mock API 时按 Node 当前支持的形态启用；用到实验参数时，在脚本和测试里写明原因。

命名：`tests/cli.test.mjs` 覆盖命令行行为，`tests/config.test.mjs` 覆盖配置和环境变量，`tests/<module>.test.mjs` 覆盖核心模块。

## 钩子与随包脚本测试

随插件发布的 Node 钩子和脚本运行在用户机器上，由各 Agent 宿主调用，最容易出问题的是不同宿主传来的载荷形状。测法：

| 要点 | 做法 |
| --- | --- |
| 作为子进程运行 | 用 `spawnSync` 运行脚本，从标准输入喂宿主的 JSON 载荷，断言退出码、标准输出和标准错误；不 `import` 脚本内部函数来测 |
| 伪造外部命令 | 在临时目录放一个假的可执行文件（例如 `gh`、`git`），把这个目录放到 `PATH` 最前；假命令按测试需要返回固定输出，或把收到的参数写进文件供断言 |
| 每个宿主一份载荷样例 | 每个支持的宿主保留一份真实形状的载荷夹具；字段名和大小写（驼峰或下划线）因宿主而异，新增宿主时先加夹具再改脚本 |
| 隔离状态目录 | 用 `XDG_STATE_HOME`、`HOME` 之类的环境变量指向 `mkdtemp` 目录，不读写开发者本机状态；脚本会写会话或凭证文件时，断言目录和文件权限（例如 `0700`、`0600`） |

这些脚本同样要进 `node --check` 和 ESLint 的覆盖范围。

## 敏感配置和输出规则

- 状态输出可以展示应用标识、会话或资源标识、服务地址和布尔检查结果，但不得输出密钥、访问令牌或完整认证头。
- 错误消息不得拼接敏感值原文；测试用假值断言输出不包含该值。
- 使用 secrets 的真实集成检查只放合入后或定时工作流，并关闭调试输出。
- 诊断报告、日志和临时文件若可能包含环境变量，要显式过滤，或不在持续集成上传。
- 默认测试不读取开发者机器上的真实配置文件，除非用户明确选择真实集成测试。

## 发布包内容测试

`npm pack --dry-run` 无论包里少了什么都返回成功，不构成门禁。发布到 npm 或经 `npx` 调用的工具，用一条真正解包断言的测试保护“包里有运行时要的东西”：

1. 用 `npm pack --pack-destination <mkdtemp 目录>` 打包。
2. 读取这个目录，找唯一的 `.tgz`。不要解析 `npm pack --json` 的输出：它的形状随 npm 主版本变化（2026-12 来源仓库记录到 npm 12 把数组改成了以包名为键的对象）。
3. 用 `tar -tzf` 列出文件，断言 `package/<bin-entry>`、`main` 或 `exports` 指向的文件，以及运行时按路径读取的模板、技能、清单等资源都在包里；需要检查内容时用 `tar -xOzf` 取单个文件。

规则：

- 运行时只读取随包发布的路径。新增运行时会读取的文件时，同时加进 `files` 和这条测试的断言；运行时读取了没打进包的文件，是这类工具最常见的发布缺陷。
- `files` 只包含运行时目录、README、LICENSE 和必要资源。
- `engines.node` 与持续集成固定的 Node 主版本一致；最低版本要覆盖实际用到的 Node API。
- 合入 `main` 后可以加安装冒烟：打包后在临时目录安装，再经安装出的命令执行 `--help` 或只读子命令。
- 目标不是 Git 仓库时先报告这一点；用户确认初始化仓库前，不建议必需检查或本地钩子。

## 插件载荷契约（可选）

仓库随自己发布 Agent 插件或技能时加这组契约测试：

| 拦什么 | 做法 |
| --- | --- |
| 清单版本不一致 | 各运行时清单（例如 `.claude-plugin/plugin.json`、`.codex-plugin/plugin.json`）和市场清单里的版本都等于 `package.json` 的版本 |
| 技能头信息解析失败 | 用严格的 YAML 解析器解析每个 `SKILL.md` 的头信息，断言必需字段存在 |
| 技能引用失效 | 收集技能正文里的相对路径引用，断言文件都存在 |
| 钩子配置写了宿主不认的字段 | 解析 `hooks/hooks.json`，断言顶层只出现宿主支持的字段 |

## 配置防漂移测试的 Node 落点

边界见 `../../references/three-layer-model.md`：只锁有外部消费者的契约。Node 工具里的落点：

| 契约 | 锁什么 | 不锁什么 |
| --- | --- | --- |
| 包契约 | `bin` 入口存在且有 shebang；`quality` 脚本存在；`engines.node` 与工作流里的 Node 版本一致 | 各脚本的完整字符串、`files` 的逐项内容、`license`、`repository` 等元数据 |
| lint 契约 | 用 ESLint 的 `calculateConfigForFile` 取生效配置，只断言两三条被意外关掉会出事的规则（例如 `no-eval`、`no-console`）的严重度，以及按目录放开的边界：库文件禁止 `console`，`<bin-entry>` 允许 | 每条规则解析后的完整元组和默认选项，它们会随 ESLint 升级变化 |
| 工作流契约 | 必需检查名、`npm ci`、`npm run quality`、Node 版本 | 动作版本、`permissions`、触发类型的逐字匹配 |

## ESLint 规则清单

不是所有 Node 工具都要一开始引入 ESLint 或 TypeScript：

- L1 小工具：`node --check`、`node --test`、命令行冒烟和发布包内容测试通常足够。
- L2 生产工具：已经发布到 npm、作为本地守护进程运行、提供 MCP 服务、多人协作或模块边界复杂时，加 ESLint。
- L3 大型工具或 SDK：API 契约复杂时，加 TypeScript 或 `checkJs`，类型检查阻塞拉取请求。

在 `@eslint/js` 推荐规则之上加这些规则。`files` 覆盖所有交付脚本目录和测试，`<bin-entry>` 和配置模块用单独的配置块放开输出、退出和环境变量。规则名需要新增或升级时，从上方官方文档确认。

| 规则 | 拦什么 |
| --- | --- |
| `eqeqeq`（`null: "ignore"`）、`no-implicit-coercion` | 隐式类型比较和转换 |
| `no-eval`、`no-implied-eval`、`no-new-func` | 动态执行，命令行处理用户输入时事故面最大 |
| `no-promise-executor-return`、`prefer-promise-reject-errors` | Promise 构造器误返回值、拒绝值不是 `Error` |
| `array-callback-return`、`no-param-reassign`、`no-return-assign`、`no-unused-expressions`、`no-use-before-define`、`no-var`、`prefer-const`、`radix` | 常见笔误类缺陷 |
| `no-console`（允许 `warn`、`error`），`<bin-entry>` 关闭 | 库模块直接输出，应改走返回值或输出适配器 |
| `no-restricted-properties` 限制 `process.exit` 和 `process.env`，`<bin-entry>` 与配置模块放开 | 库模块退出进程、绕开配置模块读环境变量 |
| typescript-eslint 的浮空 Promise 规则（需要类型信息，规则名和配置查其官方文档） | 未处理的 Promise；纯 JavaScript 仓库没有类型信息时不加 |

## TypeScript 形态

已经用 TypeScript 写的 Node 命令行，用下面的形态让“构建、类型检查、测试的都是将来发布的代码”：

- `build` 就是 `tsc`，兼做类型检查，不另设 `typecheck` 脚本。
- 用一份独立的 `tsconfig.test.json`，包含 `src` 和 `tests`，输出到单独目录（例如 `dist-test`），让测试代码也过类型检查。
- `pretest` 先跑 `build`；`test` 先跑 `tsc -p tsconfig.test.json`，再对编译产物运行 `node --test`。
- 两份 `tsconfig` 都不包含的脚本（例如随插件发布的 `.mjs`）按 package scripts 一节接进 `node --check`。

TypeScript 或 `checkJs` 优先约束：公共配置对象、命令参数和协议消息结构；MCP 工具输入输出 schema；本地守护进程状态机和错误码联合类型。

## GitHub 工作流规则

拉取请求门禁的骨架（推送 `main`、`concurrency`、草稿任务级 `if`、不用工作流级路径过滤）见 `../../references/invocation-examples.md`。Node 侧要点：

- 任务用 `actions/setup-node` 固定最低支持主版本并打开 `cache: npm`，步骤只有 `npm ci` 和 `npm run quality`。
- 任务名固定（例如 `Node Tool Gates`），它就是规则集里的必需检查名；落地后读回规则集确认它确实是必需检查。
- 单包仓库不需要规划器。
- 用 `timeout-minutes` 防止长连接测试挂住；权限默认只给 `contents: read`。
- 真实集成检查单独一个工作流，用 `workflow_dispatch`、`schedule` 或合入 `main` 后触发。

## 发布工作流规则

发布路径和拉取请求门禁分开，形态如下：

| 环节 | 做法 |
| --- | --- |
| 触发 | 推送 `v*` 标签；`workflow_dispatch` 带一个 `dry_run` 输入，默认 `true`。发布步骤只在运行于标签引用上、并且是标签推送或 `dry_run` 为 `false` 的手动运行时执行；在分支上手动运行只做预检 |
| 校验 | 标签去掉 `v` 后必须等于 `package.json` 的版本；然后 `npm ci` 和 `npm run quality`，复用统一入口，不另列 `test`、`build`、打包步骤 |
| 工具链 | 固定 npm 主版本，不用 `npm install -g npm@latest`：拉取请求门禁用 Node 自带的 npm，发布时才升级的话，问题只在发布时暴露。2026-12 来源仓库在用：发布任务 Node 24、npm 固定 11 系列；它的注释写明可信发布要求 npm 11.5.1 以上，Node 22 自带的 npm 10 会返回 401，npm 12.0.0 下 `npm publish --provenance` 报 `MODULE_NOT_FOUND`。以目标仓库为准，升级前查 npm 官方发布说明 |
| 发布 | 优先可信发布，工作流需要 `id-token: write`，用 `npm publish --provenance`；仍用 `NPM_TOKEN` 时说明这是兼容旧流程的折中 |
| GitHub Release | npm 发布成功后执行 `gh release create "$GITHUB_REF_NAME" --generate-notes --verify-tag`，标签带连字符时加 `--prerelease`；需要 `contents: write` |
| 私有包或只发插件的仓库 | 删掉 npm 发布和 `id-token`，保留标签与版本一致检查、`npm run quality` 和 GitHub Release |

发布任务的 Node 版本可以高于拉取请求门禁固定的最低支持版本，因为可信发布对 npm 版本有下限；发布任务里先跑 `npm run quality`，发布工具链上也就过了一次门禁。

## 版本规则

- Node 版本以 `engines.node` 为起点，拉取请求门禁固定最低支持主版本；前向兼容矩阵只作补充信号。
- 依赖精确版本由 `package-lock.json` 固定；新增 ESLint、TypeScript 或测试框架时，用包管理器写入锁文件。
- 本文出现的工具版本只是来源仓库的现状，以目标仓库在用的为准，引入新版本前查官方发布说明。
