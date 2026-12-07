# Python 后端质量门禁参考

## 来源形态

本文的模式取自一个多服务 uv 工作区后端仓库（2026-12 读取）：仓库根是工作区，成员是几个入口应用（对外接口、管理后台、后台任务一类）和若干共享包，所有门禁从仓库根的 `tools/quality/run_gates.sh` 进入，拉取请求上报 `Quality Checks` 工作流里的 `Quality Gates` 任务。下文用“入口应用”“共享包”“工作单元”这类角色说法，落地时换成目标仓库的实际成员。

## 第一层：工具选型和版本策略

具体版本、规则和配置写法见 `concrete-rules.md`。

| 工具 | 作用 | 选型要点 |
| --- | --- | --- |
| Python / uv 工作区 | 统一依赖、虚拟环境和多成员工作区，所有成员在同一环境检查 | Python 版本写在 `requires-python`；精确解析由 `uv.lock` 固定，入口第一步 `uv lock --locked` 拦锁文件漂移 |
| `pyproject.toml` 依赖组 | 区分运行、测试、开发、类型桩和规划器依赖 | 每条直接依赖必须有上界并由测试执行；规划器依赖放独立依赖组，持续集成在规划前只装这一组 |
| Ruff | 同时承载静态检查和格式化，不与 Black、isort、flake8 并存 | 规则集、阈值和排除范围都写在根 `pyproject.toml`，并用生效配置测试防漂移 |
| Mypy | 类型检查 | 新仓库推荐全局 `strict` 加 `files`；存量仓库用 override 精确登记债务 |
| Import Linter | 包间依赖方向、纯计算包禁止依赖数据库、云和 Web 框架 | 契约写进根 `pyproject.toml`；新增模块是否被契约覆盖要有测试 |
| pytest、pytest-asyncio、pytest-xdist、testcontainers | 单元、异步、并行测试，以及需要真实数据库的集成测试 | 默认无网络；数据库测试用容器并限定本机地址；`pytest-cov` 只在用户要覆盖率时加 |
| pytest 静态测试 | 项目自有规则（日志契约、迁移只增、路由依赖、注册表一致等） | 按被验证对象的所有权放置，不写成独立脚本，见 `concrete-rules.md` 的“项目规则” |
| 接口产物检查 | FastAPI 等框架导出的 OpenAPI 与代码不一致 | 把导出产物纳入版本控制，导出脚本提供 `--check` 模式，在入口里运行 |
| `run_gates.sh` 加规划器 | 本地钩子、持续集成、定时和发布共用的单一入口 | shell 只编排；路径映射放可测试的 Python 规划器，登记数据与规划机制分开 |
| GitHub Actions | 必需检查的承载者 | 2026-12 来源仓库在用 `actions/checkout@v7`、`astral-sh/setup-uv@v8.2.0`，以目标仓库为准，升级前查官方发布说明；缓存键绑定锁文件 |

## 第二层：统一入口与规划器

**入口顺序。** 全量目标在仓库根按固定顺序运行：`uv lock --locked`、`uv run ruff check .`、`uv run ruff format --check .`、`uv run mypy`（检查范围来自配置里的 `files`，不在命令行传路径）、`uv run lint-imports`、各应用的接口产物 `--check`、`uv run pytest`。静态检查每次都全仓跑，秒级到分钟级的代价换来不必为它们维护路径映射；只有 pytest 按目标收窄。

**目标命名。** 目标按工作单元命名（每个入口应用和共享包一个），另有全量目标、门禁自测目标，以及挂在同一入口的附加检查类型，例如 Shell（`shellcheck`、`shfmt`，按 shebang 纳入没有后缀的钩子脚本）和 Terraform（`fmt`、`validate`、`test`）。多个目标同时命中时，取测试路径的并集一次执行，不逐个目标重复启动 pytest。

**规划器。** 通用边界（未登记路径点名失败、登记与机制分开、只有规划器崩溃才全量兜底、定时全量不经规划器）见 `../../references/invocation-examples.md`。Python 后端落地时补这几点：

- 登记数据放一个只含赋值语句的 Python 模块，用语法树测试限定它只能出现字面量赋值；改登记只跑门禁自测目标，登记写错由每日全量兜住。
- “改了就跑全量”的控制面文件写在规划机制里，不放进登记数据：规划器、统一入口、Git 钩子、质量工作流、根 `pyproject.toml`、`uv.lock`、根 `conftest.py`。登记模块不能把核对自己的测试关掉。
- 仍存在的未登记路径一次收集全部再报错，用专用退出码让入口直接失败；已删除的路径先按现存映射规划，映射随组件一起消失时才走全量。
- 共享包的消费方可以从依赖图算出（L3 可选）：用各成员声明的依赖加源码导入图（例如 Grimp）求消费方闭包，生产依赖按传递计算、测试依赖只算一跳，基准提交和目标提交两端各算一次取并集；读基准端时只读依赖事实，不执行基准代码。工作区成员少时，静态登记就够。
- 本地手动运行、没有显式给终点时，范围是基准到工作区的净变化，并用 `git ls-files --others --exclude-standard` 纳入未跟踪的新文件，全程 NUL 分隔；钩子和持续集成显式给终点时只看提交。规划用的文件集合和检查实际读取的文件集合必须是同一份。
- 规划结果为空时，打印明确的一行（例如 `no affected quality gate targets; skipping`）并成功退出，摘要里写明本次是增量检查还是已扩大为全仓。

**并行测试。** 用 `-n min(4, 核数) --dist loadfile`：按文件分发保住同一文件内测试串行执行的假设；上限 4 防止每个工作进程各起一个数据库容器；留一个环境变量（例如 `GATES_PYTEST_WORKERS=0`）切回串行排障。

**观测。** 门禁慢了以后再加：把目标、耗时和慢文件写进 `GITHUB_STEP_SUMMARY`，按工作进程、慢文件、容器启动与迁移拆分耗时。观测代码不能改变调度、输出捕获和成败。

## 第三层：调用时机

通用骨架见 `../../references/invocation-examples.md`，Agent 会话钩子见 `../../references/three-layer-model.md`。下表只写 Python 后端的落点。

| 时机 | 运行内容 | 不放什么 |
| --- | --- | --- |
| `pre-commit` | `git diff --cached -z --name-only` 取暂存的 `.py` 文件，经 `xargs -0` 交给 `uv run --no-sync ruff check --force-exclude` 和 `ruff format --check --force-exclude`；`--force-exclude` 让显式传入的被排除文件仍被排除，`--no-sync` 避免钩子里装依赖 | 全量 Mypy、pytest、依赖安装、容器 |
| `pre-push` | `run_gates.sh all --affected` | 需要云凭据、已部署环境或长时间端到端的测试 |
| Agent 会话钩子 | 会话开始时自检并修复 `core.hooksPath`；多种 Agent 宿主并存时，用一条 pytest 测试比对各宿主钩子配置一致 | 检查本身 |
| 拉取请求 | `Quality Gates` 任务：先 `uv sync --locked --only-group <规划器依赖组> --no-install-project` 再规划，有目标时 `uv sync --all-groups --locked` 后运行入口 | 工作流级路径过滤；访问已部署环境的测试 |
| 每日定时 | 同一个质量工作流加 `schedule` 触发，不经规划器直接全量，限制漏登记的暴露时间 | 外部环境巡检（另开定时工作流） |
| 合入后（L4 可选） | 拉取请求通过后，用提交状态记录实际受测的 Git 树哈希；推送默认分支时按树哈希复用这份质量证明，命中不了再跑全量 | 拉取请求已覆盖的秒级检查 |
| 发布前（L4 可选） | 发布工作流在取得云凭据之前核验质量结果，范围按发布对象的生产依赖闭包计算，不接受调用方自选 | 发布时临时升级工具 |

合入后证明和发布前核验要多维护证明脚本和发布范围规划，只在发布风险高、发布频繁时推荐。

拉取请求的比对范围按共享骨架用临时合并提交的父提交计算，另外校验它确实是两父合并提交、第二父等于 `github.event.pull_request.head.sha`，否则失败。

锁文件在仓库根时，`setup-uv` 的缓存键和 `uv` 命令都在根目录；后端放在单体仓库子目录时，缓存键指向 `<backend>/uv.lock`，`uv` 和入口在该目录运行（步骤级 `working-directory`）。

## 示例命令

```sh
# 查看当前改动会触发哪些目标
tools/quality/run_gates.sh all --affected --print-targets

# 本地跑受影响门禁（含未提交和未跟踪文件）
tools/quality/run_gates.sh all --affected

# 持续集成兜底、定时和发布前跑全量
tools/quality/run_gates.sh all

# 串行排障
GATES_PYTEST_WORKERS=0 tools/quality/run_gates.sh <unit>
```
