# Node 工具质量门禁参考

## 样例形态

本技能的做法依据两类 Node 仓库在 2026-12 的门禁：

- **发布到 npm 的 TypeScript 命令行**：`build` 用 `tsc` 兼做类型检查，测试先过类型检查再跑编译产物；发布包内容测试打包后解包断言；入口测试通过符号链接调用 `bin`；随仓库发布的插件钩子以子进程测试；插件清单与 `package.json` 的版本一致性用契约测试锁住；拉取请求和推送 `main` 都跑测试；标签触发发布，npm 发布成功后再创建 GitHub Release。
- **只发布 Agent 插件、附带 Node 脚本的私有仓库**：`package.json` 为 `private: true`、没有 `bin`，脚本只有 `build`（`node --check`）、`lint`、`test`、`quality`，`node --check` 和 ESLint 都覆盖插件脚本目录；发布只建 GitHub Release，不发 npm。

两类仓库都没有本地 git 钩子，必须阻止合并的检查都交给持续集成。Node 工具门禁不套用网页前端的浏览器或打包器规则；低成本的默认门禁先保护统一入口、命令行入口、原生测试、发布包内容和敏感值边界。

## 第一层：工具选型和版本策略

| 工具 | 作用 | 版本选择建议 |
| --- | --- | --- |
| Node.js | 执行命令行、语法检查和原生测试 | 拉取请求门禁固定 `engines.node` 的最低支持主版本；需要前向信号时加最新版矩阵，但不作为唯一必需检查。发布任务的 Node 版本受可信发布的 npm 下限约束，见 `concrete-rules.md` 的发布一节 |
| npm 与 `package-lock.json` | 可复现安装和统一脚本入口 | 锁文件提交，持续集成用 `npm ci`；拉取请求门禁用 Node 自带的 npm；发布任务固定 npm 主版本，不用 `npm@latest` |
| `npm run quality` | 本地、持续集成和发布共用的唯一入口 | 所有测试和检查都要能从它到达 |
| `node --check` | 纯 JavaScript 的低成本语法检查 | 覆盖所有交付到用户机器上的脚本目录，不只 `src`；不替代 lint 或测试 |
| `node --test` | 原生测试 | 用默认发现规则或通配，不手写文件清单；已有 Vitest 或 Jest 时保留，不并存多个框架 |
| ESLint | 语法检查覆盖不到的危险模式和输出、退出边界 | L2 起默认；锁文件固定精确版本 |
| TypeScript `tsc` | 已用 TypeScript 的仓库：构建兼做类型检查，测试也过类型检查 | 纯 JavaScript 小工具不为门禁迁移；需要类型约束时可用 `checkJs` |
| 发布包内容测试 | 打包到临时目录、解包断言 `bin` 和运行时资源都在包里 | 不依赖 `npm pack --json` 的输出形状，它随 npm 主版本变化 |
| 钩子与随包脚本测试 | 以子进程运行随插件发布的脚本，喂各宿主的载荷，伪造外部命令 | 随仓库发布钩子或脚本时加入 |
| 插件载荷契约 | 清单版本一致、技能头信息可解析、引用文件存在、钩子配置字段合法 | 随仓库发布 Agent 插件或技能时加入 |
| 配置防漂移测试 | 锁包入口、统一入口、必需检查名等外部契约 | 边界见 `../../references/three-layer-model.md`，Node 落点见 `concrete-rules.md` |
| 受影响范围规划器 | 多包仓库按差异选择要跑的包 | 单包仓库不需要，直接跑全量；多包仓库按 `../../references/invocation-examples.md` 的规划器边界做 |
| GitHub Actions | 拉取请求与推送 `main` 的门禁、合入后安装冒烟、定时巡检、发布 | 动作主版本以目标仓库在用的为准，引入新版本前查官方发布说明 |

## 第二层：规则配置参考

| 配置或脚本 | 规则 |
| --- | --- |
| `package.json` 脚本 | `build`、`lint`、`test` 由 `quality` 串联；纯 JavaScript 仓库不提供 `typecheck` 别名，免得让人以为有类型检查；不用 `node:test` 的测试脚本也并进 `quality` |
| `package.json` `bin` | 指向入包文件，保留 shebang，经符号链接调用能正常输出 |
| `package.json` `files` | 只发运行时需要的文件；运行时只读取随包发布的路径，由发布包内容测试兜住 |
| `package.json` `engines` | 与持续集成固定的最低 Node 主版本一致 |
| 版本号 | `--version` 输出、MCP 握手里的服务版本、插件清单版本都从 `package.json` 读取或与它一致，并有测试 |
| ESLint 配置 | 库模块禁止 `console`、`process.exit` 和直接读 `process.env`，命令行入口和配置模块单独放开 |
| 原生测试 | 覆盖参数解析、配置优先级、协议边界、错误码、异步退出和资源释放 |
| 敏感配置 | 状态输出和错误消息不得包含密钥、访问令牌或认证头；测试用假值断言输出不含它 |
| 外部服务边界 | 默认测试不碰真实第三方服务和开发者本机配置；真实集成放手动、合入后或定时工作流 |
| 发布 | 标签版本等于 `package.json` 版本；发布前跑 `npm run quality`；固定 npm 主版本；优先可信发布 |

## 具体规则文件

具体脚本规则、命令行入口测试、钩子测试、发布包内容测试、插件载荷契约、ESLint 与 TypeScript 形态、配置防漂移测试和发布工作流见 `concrete-rules.md`。需要写入或调整目标仓库规则配置时，先读取该文件，不要只依赖本总览。

## 第三层：触发时机建议

| 时机 | 适合检查 | 不适合检查 | 参考建议 |
| --- | --- | --- | --- |
| 目标仓库指令文件（AGENTS.md）里的“改了什么跑什么”表 | 告诉 Agent 和开发者按改动跑哪条命令，例如改插件脚本跑哪个测试、改发布配置跑哪条检查 | 必须阻止合并的规则 | 不装本地钩子时的默认做法 |
| `pre-commit`（可选） | 暂存文件的格式化和 lint 自动修复 | 全量测试、打包 | 引入格式化工具后再考虑 |
| `pre-push`（可选） | `npm run quality` | 需要外部凭证、长连接或网络的测试 | 团队明确要本地硬门禁时才加 |
| 拉取请求和推送 `main` | `npm ci` 后跑 `npm run quality` | 工作流级路径过滤 | 设为必需检查；推送 `main` 的运行覆盖只改插件载荷、不触发发布的变更，骨架见 `../../references/invocation-examples.md` |
| 合入 `main` 后 | 打包后在临时目录安装，再执行 `--help` 或只读子命令 | 拉取请求已覆盖的检查 | 发布型命令行建议加 |
| 定时工作流 | 依赖审计、对外部服务做只读自检的命令、真实接口权限冒烟 | 必须阻塞每个拉取请求的基础门禁 | 使用 secrets，且不输出敏感值 |
| 发布 | 标签与版本一致、`npm run quality`、发布、GitHub Release | 发布时临时升级工具链 | 见 `concrete-rules.md` 的发布一节 |

补充：

- 目标还不是 Git 仓库或没有锁文件时，先把“是否初始化仓库、是否生成并提交 `package-lock.json`”列为用户确认项，不要假设 `npm ci`、必需检查或本地钩子可用。
- 必需检查是否真的生效，落地后按 `../../references/github-review-and-rulesets.md` 读回，不以仓库文档为准。

## 示例

共享的钩子和工作流骨架见 `../../references/invocation-examples.md`。Node 工具套用骨架时只换两处：`actions/setup-node` 的 `node-version` 用最低支持主版本并打开 `cache: npm`；门禁步骤换成 `npm ci` 和 `npm run quality`。任务名取一个稳定的名字（例如 `Node Tool Gates`），它就是规则集里的必需检查名。
