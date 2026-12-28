# AI Team Kit

[English](README.md) | **简体中文**

让强大的云端模型负责规划和审查，让你自己显卡上的模型负责写代码。

你只需要跟 **Claude Code**（或 **Codex**）对话。它会把需求拆成工单，通过 **OpenCode** 派给本地模型，再检查结果，不合格就返工，合格就提交。

```mermaid
flowchart LR
    You["你"] --> O["Claude Code 或 Codex<br/>规划和审查"]
    O -- "工单" --> D["dispatch.mjs"]
    D --> W["OpenCode<br/>改文件、跑命令"]
    W <--> B["Basalt<br/>显卡上的本地模型"]
    W -- "代码改动" --> O
```

不需要 API key。Claude Code 和 Codex 用普通订阅账号登录，本地模型免费运行。规划和审查仍会消耗订阅额度。

## 需要准备

- Windows 10 或 11，NVIDIA RTX 50 系列显卡（Basalt 的要求）
- [Basalt 桌面端](https://basaltllm.com/desktop/)，并已装好一个模型
- 包含 Claude Code 的 Claude 套餐，或用于 Codex 的 ChatGPT 账号

测试环境：RTX 5090、Qwen4-35B-A3B、Basalt 引擎 0.11.0、OpenCode 2.6.7、Claude Code 2.1.358、Node.js 26。用 Codex 调度的部分已配置好，但还没有完整实测。

## 安装

### 1. 安装工具

在 PowerShell 里运行：

```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

关掉终端重新打开，再运行：

```powershell
npm install -g @opencode/cli
irm https://claude.ai/install.ps1 | iex
```

如果用的是 VS Code 里的终端，每次装完新工具都要把 VS Code 整个关掉再打开，否则会找不到新命令。

检查四个工具是否都显示版本号：

```powershell
node --version
git --version
opencode --version
claude --version
```

### 2. 启动 Basalt 并核对设置

打开 Basalt 桌面端，加载模型，并保持开着。关掉它，模型也会停止。

把 Basalt 的配置和日志跟 `opencode.jsonc` 对照：

| Basalt 里 | `opencode.jsonc` 里 | 本仓库默认值 |
|---|---|---|
| 配置中的 `alias` | 模型名，共**两处**：`"model"` 和 `"models"` 下面 | `qwen4` |
| 日志中 `ready http://127.0.0.1:...` 的端口 | `baseURL` | `18080` |
| 配置中的 `max-context` | `limit.context`，要比 Basalt 的值略小 | `200000` |
| 自动生成的 `engine.key` 文件 | `apiKey` | 自动读取 |

编程代理需要较大的上下文。Basalt 自己的默认值 8192 太小，至少要用 65536。

### 3. 测试本地模型

下载本仓库，在它的文件夹里打开终端，运行：

```powershell
opencode run --auto "Create hello.js that prints hi, then run it with node"
```

输出里有 **`> build · qwen4`**（你的模型名）和 `hi`，就说明成功了。

> [!WARNING]
> 如果显示的是别的名字，比如 `big-pickle`，说明 OpenCode 没找到 `opencode.jsonc`，改用了**云端**模型。请确认终端就在 `opencode.jsonc` 所在的文件夹。

### 4. 测试派活

```powershell
New-Item -ItemType Directory -Force .orders | Out-Null
@"
# Goal
Create greet.js that prints: dispatch works

# Files to change
- greet.js: new file, one console.log line

# Acceptance command
node greet.js
"@ | Set-Content .orders\test.md -Encoding ascii
node dispatch.mjs test
node greet.js
```

应该先看到 `exit code 0`，再看到 `dispatch works`。测完清理：

```powershell
Remove-Item hello.js, greet.js, .orders\test*
```

## 用到自己的项目

改好前两行的路径，再整段运行。已有的文件会跳过，不会覆盖。

```powershell
$src = "C:\path\to\ai-team-kit"
$dst = "C:\path\to\your-project"
if (Test-Path $dst) {
  foreach ($i in "AGENTS.md","AGENTS.override.md","CLAUDE.md","opencode.jsonc","dispatch.mjs",".claude\settings.json",".codex\rules\worker.rules") {
    if (Test-Path "$dst\$i") { "Skipped, already exists: $i" }
    else { New-Item -ItemType Directory -Force (Split-Path "$dst\$i") | Out-Null; Copy-Item "$src\$i" "$dst\$i"; "Copied: $i" }
  }
  Add-Content "$dst\.gitignore" "`n.orders/"
} else { "Folder not found: $dst" }
```

如果跳过了 `AGENTS.md` 或 `CLAUDE.md`，需要手动合并内容。项目必须是 git 仓库，并且至少提交过一次，因为审查依赖 `git diff`。

## 日常使用

1. 打开 Basalt 桌面端，等模型加载完。
2. 在项目文件夹里打开终端。
3. 运行 `claude`，直接说需求。

推荐的提示词写法：

```text
目标：给 slug.js 加可选的 maxLength 参数，超长时在单词边界截断
范围：只改 slug.js 和 slug.test.js
验收：node --test slug.test.js 全部通过，不改原有测试

按流程拆任务，派给本地模型，不要自己写代码。
先给我看任务列表。
```

想确认是不是本地模型干的活，就在日志里找你的模型名：

```powershell
Select-String -Path .orders\*.log -Pattern "qwen4" -List
```

### 用 Codex 代替 Claude

```powershell
npm install -g @openai/codex
codex
```

用 ChatGPT 账号登录并信任文件夹，否则派活规则不会生效。不要在同一个项目里同时运行 Claude Code 和 Codex。

## 文件说明

| 文件 | 作用 |
|---|---|
| `AGENTS.override.md` | 调度者规则，Claude Code 和 Codex 共用 |
| `CLAUDE.md` | 只有一行，引用上面的文件 |
| `AGENTS.md` | 本地模型的规则 |
| `opencode.jsonc` | 让 OpenCode 连接 Basalt，并拦截危险命令 |
| `dispatch.mjs` | 把工单派给本地模型，并显示日志结尾 |
| `.claude/settings.json` | 让 Claude Code 派活时不用每次询问 |
| `.codex/rules/worker.rules` | 让 Codex 可以在沙箱外派活 |

工单和日志保存在 `.orders/`，git 会忽略它。

`AGENTS.md` 不能删。没有它，OpenCode 会去读 `CLAUDE.md`，本地模型就会以为自己是调度者。

## 常见问题

| 问题 | 解决办法 |
|---|---|
| 找不到 `npm` 或 `claude` | 重开终端；在 VS Code 里要重启整个软件 |
| 连接失败 | 打开 Basalt 桌面端，等模型加载完，并核对端口 |
| `missing or wrong API key` | 检查 `opencode.jsonc` 里 `engine.key` 的路径 |
| `request exceeds the context window` | 调大 Basalt 的 `max-context`，或调小 `limit.context` |
| Claude 自己写了代码 | 在项目文件夹里重启 Claude，并要求它派活 |

## 安全提醒

本地模型以 `--auto` 方式运行，改文件和执行命令时不会询问。`opencode.jsonc` 里的禁止规则能防住常见误操作，但**不是沙箱**。请经常提交代码，敏感项目请放在容器里运行。

不要提交 `engine.key`、`.env` 文件和 `.orders/` 文件夹。
