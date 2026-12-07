# Python 后端具体规则参考

本文件只放 Python 后端的具体规则。先用 `platform-quality-gates.md` 判断工具和触发时机；需要写入 `pyproject.toml`、`conftest.py` 或静态测试时，再加载本文件。跨栈原则（配置防漂移只锁外部契约、规模上限、写入纪律）在 `../../references/` 下，这里只写 Python 的落法。

## 官方文档入口

需要更多规则、确认最新规则名、配置字段、命令参数或升级版本时，先查官方文档，不要只凭模型记忆补规则。

- uv 依赖管理：https://docs.astral.sh/uv/concepts/projects/dependencies/
- uv 工作区：https://docs.astral.sh/uv/concepts/projects/workspaces/
- Ruff 规则目录：https://docs.astral.sh/ruff/rules/
- Ruff 配置项：https://docs.astral.sh/ruff/settings/
- Mypy 配置文件：https://mypy.readthedocs.io/en/stable/config_file.html
- Pydantic Mypy 插件：https://pydantic.dev/docs/validation/latest/integrations/dev-tools/mypy/
- Import Linter：https://import-linter.readthedocs.io/
- Grimp（导入图）：https://grimp.readthedocs.io/
- Pytest 标记：https://docs.pytest.org/en/stable/how-to/mark.html
- pytest-xdist：https://pytest-xdist.readthedocs.io/
- testcontainers：https://testcontainers-python.readthedocs.io/
- FastAPI 依赖：https://fastapi.tiangolo.com/tutorial/dependencies/

## 依赖上界

每条直接依赖必须有上界，由测试执行：读根和每个成员的 `pyproject.toml`，运行依赖、各依赖组和构建依赖都只接受 `~=` 或 `>=…,<…`。质量工具用 `~=` 锁补丁线，类型桩可以用 `>=,<` 锁主版本线；精确解析交给 `uv.lock`，入口第一步 `uv lock --locked`。

2026-12 来源仓库在用 `ruff~=0.15.18`、`mypy~=2.1.0`、`import-linter~=2.12.0`、`pytest~=9.1.1`、`pytest-asyncio~=1.4.0`、`pytest-xdist~=3.8.0`、`types-PyYAML>=6.0.12,<7`，以目标仓库为准，升级前查官方发布说明；Mypy 主版本升级尤其要先读变更说明。

## Ruff

只全局忽略中文标点三条 `RUF001`、`RUF002`、`RUF003`。`E501` 保留：格式化不会拆长字符串和长注释。`S101` 只在测试目录和门禁目录按文件豁免。FastAPI 依赖统一写成 `Annotated[..., Depends()]`，就不需要放行 `B008`（推荐写法以 FastAPI 官方文档为准）。

| 启用的规则族 | 拦什么 |
| --- | --- |
| `E` `W` `F` `I` `N` `UP` | 基础错误与警告、未定义名和未用导入、导入排序、命名、语法现代化 |
| `B` `BLE` `A` `PIE` `ARG` `RUF` | 易错模式、过宽地捕获 `Exception`、遮蔽内建名、多余写法、未用参数、Ruff 原生规则 |
| `C4` `SIM` `PTH` | 推导式和控制流简化、推动 `pathlib` |
| `DTZ` `ASYNC` | 不带时区的时间、异步函数里的阻塞调用 |
| `S` `T20` | Bandit 安全规则、遗留的 `print` |
| `LOG` `G` | 日志调用误用、日志消息里提前格式化 |
| `TID` `EXE` `YTT` `PLE` `PLW` | 符号级导入黑名单（模块级边界交给 Import Linter）、可执行位与 shebang、`sys.version` 误用、Pylint 错误与警告子集 |
| `C901` `PLR0915` `PGH004` | 代码规模，见下节 |

暂不启用：`D`、`TRY`、`EM`、`PERF`、`FBT`、`PT`、`TC` 和整个 `PLR`（只逐条启用 `PLR0915`），这些族里主观风格判断多，收益低于噪音。规则名以 Ruff 官方规则目录为准。

**按文件豁免**只给场景，不给目录级债务：`__init__.py` 放行再导出的 `F401`；测试目录放行 `S101` 和测试惯用写法；门禁目录和运维脚本放行各自需要的少数规则。每条豁免写注释说明理由和已知代价；生产源码目录不做 `S`、`T20` 的目录级豁免；任何豁免里都不出现规模规则。

**排除范围**只排除外部托管的内容（例如从别处同步进来的技能或供应商代码），并用测试断言排除列表恰好等于这些外部内容的清单。

## 代码规模

| 规则 | 工具与配置位置 | 要点 |
| --- | --- | --- |
| 函数复杂度 | Ruff `C901`，`[tool.ruff.lint.mccabe] max-complexity` | 来源仓库上限 20 |
| 函数语句数 | Ruff `PLR0915`，`[tool.ruff.lint.pylint] max-statements` | 来源仓库上限 80 |
| 文件行数 | 仓库自写 pytest 测试（Ruff 没有文件行数规则） | 来源仓库源码 600 行、测试 1200 行，与同团队客户端对齐；测试档按路径里的测试目录段或 `test_` 前缀判定 |
| 禁止行内抑制 | Ruff `PGH004` 拦空白 `noqa`；文件行数测试顺带扫描注释记号 | 拦空白 `# noqa` 和点名规模规则的 `noqa`，规模规则只能拆代码，不能抑制 |

阈值是推荐起点，先与同团队其他端对齐；存量超限按共享参考登记基线，只拦新增。

## 生效配置防漂移

原则见 `../../references/three-layer-model.md`。Ruff 至少有这几条途径能让文件或规则悄悄逃检：`exclude`、`extend-exclude`、`lint.exclude`、`extend` 引入的外部配置、`respect-gitignore`。只断言配置键守不住，推荐两类守卫并存：

- 声明断言：读 `pyproject.toml`，断言必需规则族都在、全局忽略不含 `E501`、`S101`、`B008`、按文件豁免里没有规模规则、生产源码目录不豁免 `S` 和 `T20`。它让意图出现在差异里。不锁完整规则列表。
- 生效值断言：用 `ruff check --show-files` 的结果与 `git ls-files '*.py'` 求差，只允许外部托管目录缺席；用 `ruff check --show-settings` 断言阈值、启用规则和 `linter.exclude` 为空。它兜住枚举不到的途径。命令输出格式随 Ruff 版本变化，以目标仓库版本的文档为准。

## Mypy

两条路线，由用户选：

- 新仓库：全局 `strict = true`，`files` 列出各成员的 `src` 目录，`explicit_package_bases = true`。缺类型的第三方库补类型桩（例如 `boto3-stubs[<services>]`、`types-PyYAML`），不开 `ignore_missing_imports`。
- 存量仓库：先用 `[[tool.mypy.overrides]]` 按模块精确登记债务，不用全局 `ignore_errors`；偿还一个模块删一行，新模块不进债务清单。

Pydantic 插件可选，引入前查官方文档确认对目标仓库的收益。Mypy 只检查 `files` 里的源码，测试不在其中：用 `NewType` 做编译期约束时，要拦的调用方必须在源码里。

## Import Linter

开启 `include_external_packages = true` 后，契约可以禁止第三方库。用占位包名写三类通用契约：

| 契约 | 类型 | 要点 |
| --- | --- | --- |
| 入口应用互相独立 | `independence` | `modules` 列出各入口应用的根包 |
| 共享包零上游 | `forbidden` | 共享包不得导入任何入口应用 |
| 纯计算包不依赖基础设施 | `forbidden` | 策略、领域计算类包禁止导入 `sqlalchemy`、云厂商 SDK、`fastapi`、HTTP 客户端等外部包 |

- 新增模块是否被应有的契约覆盖，用测试核对；不在根包里的检查器或工具目录，用语法树测试补等价约束。
- 新的禁止项并入同一来源包的既有契约，不另起一条。
- `ignore_imports`、`allow_indirect_imports` 这类放宽选项，每个都去掉试一次，确认去掉后契约确实失败再保留，并注释理由。
- 动态导入、`__init__` 副作用和子进程启动边界，静态契约看不见，用静态测试或运行时测试兜底。

## 测试分层与默认无网络

**目录即分层。** 测试按执行层放目录：`unit`、`static`、`integration/<http|database|object_store|cli>`、`e2e`。用一条测试断言每层允许和禁止的东西：`unit` 和 `static` 里不得出现数据库标记、`TestClient` 和容器；`integration/database` 必须带 `database` 标记。这样规划器和并发调度能按目录判断成本。

**默认无网络的实现形状：**

- 根 `conftest.py` 的自动夹具替换 `socket.connect` 和 `socket.create_connection`，默认拒绝出站连接；只留一个环境变量整体放开。
- 豁免标记（例如 `database`）双重限定：只在白名单目录内生效，且只放行本机地址。启动容器的会话级夹具在启动前就先限制为本机，不能因为作用域更高而绕过。
- 守卫本身有自测：未标记的测试连外部地址会失败，标记测试在白名单目录外仍会失败。
- `addopts` 默认用 `-m` 排除访问已部署环境的标记（例如 `e2e`），这些测试放定时、手工或发布前工作流。

## 项目规则

项目规则写成 pytest 静态测试，不写独立脚本。按被验证对象的所有权放：只关乎一个工作单元的放 `<unit>/tests/static/`；跨单元的放门禁目录（例如 `tools/quality/`），并让每个目标的测试路径都带上门禁目录，否则改任一单元时跨单元规则不会运行。判定逻辑和全仓扫描分开写：判定函数单独自测，扫描测试只负责遍历和汇总。

### 规则形状与机制

| 规则形状 | 机制 | 自测方式 |
| --- | --- | --- |
| 代码里不许出现某种调用、导入或参数写法 | `ast` 遍历的静态测试 | 合法样本、违规样本各一段源码字符串 |
| 两份清单必须一致（登记表与实现、配置与代码） | 两个文件双向核对，各自缺的都报 | 各删一侧一项，两个方向都失败 |
| 两类值不能混用（例如不同实体的 ID） | `NewType` 加 Mypy | 写一处混用，确认 Mypy 报错 |
| 接口模型的字段或联合类型约束 | 导入模型，读 pydantic 字段表和联合类型成员 | 构造一个违规模型 |
| 某类路由必须或不得挂某个依赖（例如鉴权读取不访问数据库） | 遍历 FastAPI 应用的路由和依赖树 | 临时应用里挂一个违规路由 |
| 基础设施配置约束 | 按文本解析 Terraform 文件，不依赖 `terraform` 命令 | 违规片段字符串 |
| 数据库迁移只增不改 | 对主干做 `git diff`，迁移目录只允许新增文件 | 在临时仓库里改一个旧迁移 |
| 诊断日志契约 | 语法树检查记录器名前缀、字段蛇形命名、禁止 `payload`、`token`、`headers` 等敏感字段名 | 合法样本、违规样本、全仓扫描三段 |
| 存量违规暂不能清零 | 逐文件登记违规次数和理由，只拦新增和超出 | 登记文件之外新增一处违规会失败 |

交付前自查（通用的“先在真实违规上失败、看不懂的写法直接失败、遍历集合先断言非空、报错写明怎么改和去哪登记”见 `../../references/landing-safety.md`）：

- 确认改动这条检查读取的任一输入文件时，规划器会跑到它；
- 检测器自测只比对违规种类，不写死行号；
- 手写的文件清单改成按目录发现；
- 每个放宽选项都去掉试一次。
