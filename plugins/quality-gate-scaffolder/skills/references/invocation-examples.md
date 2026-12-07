# 调用时机骨架

这个文件只放跨技术栈通用的调用骨架。平台工具选型和触发时机写到各平台的 `references/platform-quality-gates.md`；具体 lint 规则、自定义规则和项目门禁清单写到各平台的 `references/concrete-rules.md`。骨架里的动作版本和路径是示意，以目标仓库在用的为准，引入新版本前查官方发布说明。

## 本地钩子边界

- `pre-commit` 只做暂存区的秒级检查：空白、冲突标记、可安全自动修复的文件级检查。
- `pre-push` 做基于差异的受影响门禁：单元测试、静态检查、类型检查、项目自有规则。
- 本地钩子是便利层，不是权威层；必须阻止合并的规则要进入拉取请求的必需检查。
- 子步骤的完整日志写到临时目录，终端只打印摘要，失败时再打印对应日志。

文件名一律用 NUL 分隔传递，带空格或非 ASCII 字符的路径才不会被拆错：

```sh
#!/bin/sh
set -eu
cd "$(git rev-parse --show-toplevel)"

git diff --cached --check -- . ':(exclude)*.md'

if [ -n "$(git diff --cached --name-only --diff-filter=ACMR)" ]; then
  git diff --cached -z --name-only --diff-filter=ACMR | tools/quality/check-staged.sh --null
fi
```

`pre-push` 的比对基准用与默认分支的共同祖先，不用 `remote_sha`：新分支第一次推送时远端没有对应引用，`remote_sha` 是全零，按它比对会退化。分支叠在另一个功能分支上时，也可以先取上游跟踪分支的共同祖先。取不到基准时退回全量并打印原因。手动执行时标准输入为空，走当前 `HEAD`。

检查读的是工作树，不是被推送的提交。所以被推送的提交不是 `HEAD`、或工作树有未提交改动时，直接失败并说明怎么办，退回全量也没用。嫌这条太严时，只检查被读取的输入文件有没有未提交改动：

```sh
#!/bin/sh
set -eu
cd "$(git rev-parse --show-toplevel)"

default_ref="$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || echo origin/main)"

run_for() {
  local_sha="$1"
  if [ "$local_sha" != "$(git rev-parse HEAD)" ]; then
    echo "pre-push: 推送的 $local_sha 不是当前 HEAD；切到要推送的分支后再推" >&2
    exit 1
  fi
  if ! git diff --quiet HEAD; then
    echo "pre-push: 工作树有未提交改动，检查结果会混进它们；先提交，或用 git stash push -u 暂存后再推" >&2
    exit 1
  fi
  if base="$(git merge-base "$local_sha" "$default_ref" 2>/dev/null)"; then
    GATES_BASE_REF="$base" GATES_HEAD_REF="$local_sha" tools/quality/run_gates.sh all --affected
  else
    echo "pre-push: 找不到与 $default_ref 的共同祖先，跑全量" >&2
    GATES_HEAD_REF="$local_sha" tools/quality/run_gates.sh all
  fi
}

pushed=0
while read -r _local_ref local_sha _remote_ref _remote_sha; do
  case "$local_sha" in *[!0]*) ;; *) continue ;; esac   # 删除远端分支，跳过
  run_for "$local_sha"
  pushed=1
done
[ "$pushed" = 1 ] || run_for "$(git rev-parse HEAD)"     # 手动执行
```

## 受影响范围规划器边界

- shell 只负责 Git、环境变量、临时文件和进程调用；路径到目标的映射放在可测试的规划器里。
- 登记数据和规划机制分开：一份登记表写“哪些路径属于哪个目标”，规划器只读登记表。门禁脚本、登记表、工作流、锁文件、工具链版本这些控制面文件改动时跑全量。
- **未登记的路径点名失败**，不保守扩大范围：报错写明去哪里登记。保守扩大会让漏登记永远不被发现。
- 只有规划器自身崩溃或基准解析失败时才全量兜底，并在日志里说明原因。
- 准入判据是“漏跑会让哪个检查给出错误结论”：只收会被某个检查器读取的文件。新增检查时，它读取的每个输入文件都要接进登记表，并给规划器写自测。
- 检查配置文件本身变了（例如 lint 配置新增规则），对应检查退回全量，否则存量违规只能靠定时全量发现。
- 规划结果以机器可读形式传给 shell，用 NUL 分隔字段；输出认不出时直接失败。
- 定时全量运行不经规划器，用来限制漏登记的暴露时间。

## 拉取请求工作流骨架

必需检查对应的任务**每次都要实际跑过**，不能在任务内部根据规划结果把门禁步骤全部跳过：被跳过的步骤让任务以通过上报，纯文档的拉取请求就等于没过门禁也拿到了绿灯。默认在持续集成里跑固定的阻塞集合；受影响模式主要给本地钩子用。确需在持续集成里按范围省时，要满足上面的规划器边界，并用一条测试锁住“什么情况下可以少跑”。

草稿用任务级 `if` 跳过是安全的：被条件跳过的任务报告成功，转为 Ready 时 `ready_for_review` 会触发新的一轮。不要用工作流级的 `paths` 过滤，必需检查会一直停在等待状态。

拉取请求的比对范围用检出的临时合并提交的两个父提交计算，不用事件里的 `base.sha`：基准分支在拉取请求打开后前进过时，`base.sha` 是旧值。

```yaml
name: Quality Checks

on:
  pull_request:
    types: [opened, ready_for_review, reopened, synchronize]
  push:
    branches: [main]
  schedule:
    - cron: "0 2 * * 1-5"

concurrency:
  group: quality-${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

permissions:
  contents: read

jobs:
  gates:
    name: Quality Gates
    if: github.event_name != 'pull_request' || github.event.pull_request.draft == false
    runs-on: ubuntu-24.04
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v5   # 以仓库在用的主版本为准
        with:
          fetch-depth: 0
          persist-credentials: false
      - name: Run gates
        run: |
          if [ "${{ github.event_name }}" = "pull_request" ]; then
            # 检出的是临时合并提交：第一个父提交是基准分支当前位置，第二个是拉取请求头。
            # 需要比对范围的检查（例如受影响模式、变更记录检查）读这两个变量。
            GATES_BASE_REF="$(git rev-parse HEAD^1)" GATES_HEAD_REF="$(git rev-parse HEAD^2)" \
              tools/quality/run_gates.sh all
          else
            tools/quality/run_gates.sh all
          fi
```

推送到默认分支的运行覆盖“只改载荷、不经拉取请求”的情况；仓库禁止直接推送时也保留，它是合入后结果的记录。合入默认分支就会触发发布的仓库，加一步拒绝提交信息或拉取请求正文里的跳过持续集成标记。

工作流文件本身也是被检查的对象：可以加一个契约任务，解析 YAML 后断言任务守卫、触发器、缓存键和必需检查名，再用改坏的副本证明断言会失败。工作流静态检查用固定版本的 actionlint，见 `gate-levels-and-template.md`。

## 合入后、定时和发布

- 合入默认分支后跑昂贵但需要尽快发现的问题：全量构建、发布演练、平台专属深度分析。
- 定时工作流跑重型回归和环境型检查：截图、设备、外部服务巡检、依赖扫描。用“上次成功运行覆盖的提交”判断要不要跑，按工作流文件名查询；失败归因要覆盖已取消和超时，不只认失败。
- 发布流程复用拉取请求门禁的同一个入口和同一套固定版本的工具链，不在发布时临时升级到最新版；发布前核验被发布的提交在默认分支上已经通过门禁。
- 这些工作流可以上传产物或创建议题，但不替代拉取请求的必需检查。
