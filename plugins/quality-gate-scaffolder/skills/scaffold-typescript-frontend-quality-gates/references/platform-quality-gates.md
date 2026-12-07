# TypeScript 前端质量门禁参考

## 已验证的两种形态

先判断目标仓库属于哪种形态，再套用下面的表。两种形态用的工具相同，差别在入口、范围计算和逐包调用方式。

| 形态 | 识别特征 | 统一入口 | 来源仓库的必需检查名 |
| --- | --- | --- | --- |
| 单包子目录 | 前端在 `<前端目录>/` 下，和其他技术栈同仓，一个 `package.json` | 根目录 `tools/quality/run_gates.sh` 进入前端目录，依次跑 lint、typecheck、format check、test | `Frontend Gates` |
| 工作区多包 | 有 `pnpm-workspace.yaml` 或 `workspaces` 字段，多个应用包加共享包 | 根目录 `tools/quality/run_gates.sh`，分全量和按改动范围两种模式；根脚本统一调 Biome，各包脚本逐个调用 | `Quality Gates` |

检查名按是否和其他技术栈同仓来定，与形态无关：前端和其他技术栈同仓时用 `Frontend Gates` 区分，前端单独成仓时用 `Quality Gates`。最终以拉取请求状态列表里实际出现的任务名为准，见 `../../references/github-review-and-rulesets.md`。

## 第一层：工具选型

版本策略见 `../../references/three-layer-model.md`：锁文件固定精确版本，`package.json` 用 `~` 或 `^` 都可以。2026-12 来源仓库在用 Biome 2.5、ESLint 9（扁平配置）、typescript-eslint 8、TypeScript 5.9、Vitest 4、lint-staged 16 和 17，以目标仓库为准，升级前查官方发布说明。

| 工具 | 负责什么 | 单包形态 | 工作区形态 |
| --- | --- | --- | --- |
| 包管理器与 Node | 可复现的安装和脚本入口 | 跟随目标仓库；npm 用 `npm ci`，缓存绑定 `package-lock.json` | `packageManager` 固定 pnpm 版本；持续集成先 `corepack enable` 再 `setup-node`，`cache: pnpm` 才能找到 pnpm；安装用 `pnpm install --frozen-lockfile`。Node 版本与 `engines` 一致 |
| Biome | 格式化和基础 lint，不做类型感知规则 | 前端目录内 `biome check` | 根目录一次覆盖全仓；按范围运行时只检查改动文件 |
| ESLint 扁平配置 | 类型感知规则、React hooks、导入方向、复杂度和体量上限 | `eslint <源码目录> --max-warnings 0` | 根目录一份配置；各包声明同名 `lint` 脚本，目标目录必须落在配置的 `files` 范围内 |
| TypeScript `tsc` | 只做严格类型检查，不负责产物 | `tsc --noEmit` | 共享基础 tsconfig 加各包 `extends`，逐个工程 `tsc -p`；框架需要先生成类型的，把生成步骤写进该包的 `typecheck` 脚本 |
| Vitest | 单元测试、组件测试和门禁配置测试 | `vitest run`，组件测试用 jsdom | 按运行环境拆项目（工具脚本用 node，界面用 jsdom，接口单独一个 node 项目）；项目由目录扫描生成，不写死；门禁用 `vitest run --project <名>` 只跑受影响项目。`projects` 字段写法和支持版本查官方文档 |
| `lint-staged` | 提交前只处理暂存文件，允许安全自动修复 | 两组 glob，见 `concrete-rules.md` | 同左，配置放根目录 |
| 自写结构检查 | 包目录布局、包名约定、禁止子目录自带检查配置 | 通常不需要 | 在门禁最前面跑；嵌套配置的禁令见 `../../references/three-layer-model.md` |
| 门禁配置测试 | 把门禁配置当被测对象，防止“看着在、实际没生效” | 和业务测试同跑 | 同左，放在工具脚本的 Vitest 项目里；写法见 `concrete-rules.md` |
| 影响范围计算器 | 根据改动算出要跑哪些包、哪些项目，门禁和自动发布共用 | 规划器读登记表，输出是否命中前端 | 用仓库主语言写成可测试的纯函数，由包管理脚本暴露，例如 `pnpm <cli> scope --base <提交> [--json\|--shell]` |
| 构建与产物核对 | 受影响包能构建，产物符合预期清单 | 按耗时放合入后或拉取请求 | 部署给用户、构建只要几十秒时放进拉取请求门禁 |
| Playwright 或浏览器自动化 | 路由、交互和真实浏览器冒烟 | 场景稳定前不进必需检查，先放定向、合入后或定时工作流 | 同左 |

影响范围计算器在共享边界（`../../references/invocation-examples.md` 的规划器一节）之外，前端工作区还要做到：

- 共享包改动时，按工作区依赖图反向找出所有依赖它的包；根配置和锁文件改动影响全部包；
- 检查配置（lint、测试配置）和产物配置（构建配置、部署清单）分开归类：前者只触发检查，后者同时触发构建和发布；
- 计算器自身有单元测试，覆盖共享包、根配置、检查配置和未登记路径四类输入。

构建与产物核对的形状：对每个受影响包先构建，再把产物和登记的预期清单比对（页面、路由或静态资源）。可选再加一步反向样例：往真实产物里放一个清单外的文件，核对必须失败，证明这一步真的会拦。

## 第二层：规则落点

| 配置或脚本 | 规则要点 |
| --- | --- |
| `package.json` 脚本 | `lint` 带 `--error-on-warnings` 和 `--max-warnings 0`；`format:check` 不写文件；工作区下每个包都声明门禁调用的脚本名 |
| `lint-staged` | Biome 处理代码、JSON、CSS 和 Markdown，ESLint 只处理 `*.{ts,tsx}` |
| `biome.jsonc` | 格式化风格；规则所有权和 ESLint 不重叠；Tailwind v4 开解析器选项而不是关规则；面向消费者的产品保留无障碍规则 |
| `eslint.config.js` | 起点按仓库情况选 `strictTypeChecked` 或 `recommendedTypeChecked` 加债务清单；复杂度和体量上限；只为真实存在的出口写导入限制；工作区依赖方向用共享常量展开 |
| `tsconfig` | 必开一组严格选项，新仓库再多开四项；工作区用共享基础配置 |
| 门禁配置测试 | 配置求值、探针文件、锚定命令、替身执行、覆盖范围核对 |
| `tools/quality/run_gates.sh` | 固定顺序：结构检查、格式检查、lint、类型检查、测试，再对受影响包构建并核对产物；本地 `pre-push` 和拉取请求共用 |

每一行的具体写法见 `concrete-rules.md`。需要写入或调整目标仓库规则配置时，先读取该文件，不要只依赖本总览。

## 第三层：触发时机

通用骨架（本地钩子、拉取请求工作流、草稿处理、跳过标记、Agent 会话钩子）见 `../../references/invocation-examples.md` 和 `../../references/three-layer-model.md`，这里只写前端的取舍。

| 时机 | 适合检查 | 不适合检查 |
| --- | --- | --- |
| `pre-commit` | 暂存文件的 Biome 和 ESLint 自动修复，空白检查 | 全量类型检查、全量测试、构建、浏览器自动化 |
| `pre-push` | 按改动范围跑完整门禁，基准取与默认分支的共同祖先，取不到时退回全量并说明原因 | 需要启动浏览器或服务端依赖的端到端测试 |
| Agent 会话钩子 | 会话开始时修复 `core.hooksPath`，各宿主配置同构 | 检查本身 |
| 拉取请求 | 统一入口的完整门禁；工作区形态可按范围只跑受影响的包和 Vitest 项目，并构建受影响包、核对产物 | 工作流级路径过滤，会让必需检查一直等待 |
| 合入默认分支后 | 自动发布复用门禁的范围计算；构建慢、没放进拉取请求的仓库在这里构建；静态资源大小检查 | 每个拉取请求已经覆盖的检查 |
| 定时工作流 | 不经范围计算的全量门禁、Playwright 冒烟、截图回归、跨浏览器检查、依赖审计；有拉取请求预览部署的仓库加每日清理 | 基础 Biome、ESLint、TypeScript 检查 |

取舍说明：

- 构建放在哪里按耗时决定：构建几十秒、前端直接部署给用户时放进拉取请求门禁；更慢的放合入后，并在失败时阻止发布。
- 按范围运行时，格式检查只交给 Biome 改动文件；取文件列表用 `git diff -z --name-only --diff-filter=d`，空字节分隔，并排除已删除的文件，不把不存在的路径交给 Biome。
- 拉取请求按范围少跑时，要满足共享骨架里的规划器边界，并用一条测试锁住“什么情况下可以少跑”。
- 自动发布用同一个范围命令算出要发布的包，比对基准取“上一次成功的推送运行”对应的提交，不取推送前的提交，这样失败或被跳过的改动会并入下一次发布；手动触发在非默认分支上显式失败。
- 可选：把范围计算结果写进 `$GITHUB_STEP_SUMMARY`，方便评审者看到这次跑了什么；用 `tee` 时开 `set -o pipefail`，否则管道会吞掉失败。

## 示例

入口命令（模式名和参数名随目标仓库；共享骨架用 `--affected`，也可以写成 `changed --base`）：

```sh
tools/quality/run_gates.sh all                       # 全量
tools/quality/run_gates.sh changed --base "$(git merge-base HEAD origin/main)"
tools/quality/run_gates.sh --print-targets           # 列出可用模式
pnpm <cli> scope --base "$(git merge-base HEAD origin/main)" --json   # 只看范围
```

拉取请求工作流套用 `../../references/invocation-examples.md` 的骨架，前端只需替换依赖安装这几步：

```yaml
      # pnpm 工作区：先启用 Corepack，setup-node 的 pnpm 缓存才能找到 pnpm
      - run: corepack enable
      - uses: actions/setup-node@<在用主版本>
        with:
          node-version: "<与 engines 一致>"
          cache: pnpm
      - run: pnpm install --frozen-lockfile

      # 单包 npm 子目录的等价写法：
      #   cache: npm
      #   cache-dependency-path: <前端目录>/package-lock.json
      #   run: cd <前端目录> && npm ci
```

这个顺序也要被门禁配置测试锁住，`corepack enable` 挪到 `setup-node` 之后，`cache: pnpm` 就找不到 pnpm。
