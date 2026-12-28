# AI Team Kit

**English** | [简体中文](README.zh-CN.md)

Let a strong cloud model plan and review, and let a model on your own GPU write the code.

You talk to **Claude Code** (or **Codex**). It splits your request into work orders, sends each one to a local model through **OpenCode**, checks the result, asks for fixes if needed, and commits what passes.

```mermaid
flowchart LR
    You --> O["Claude Code or Codex<br/>plans and reviews"]
    O -- "work order" --> D["dispatch.mjs"]
    D --> W["OpenCode<br/>edits files, runs commands"]
    W <--> B["Basalt<br/>local model on your GPU"]
    W -- "code changes" --> O
```

No API key is needed. Claude Code and Codex sign in with your normal subscription account, and the local model is free to run. Planning and reviewing still count toward your subscription's usage limits.

## Requirements

- Windows 10 or 11 with an NVIDIA RTX 50 series card (needed by Basalt)
- [Basalt Desktop](https://basaltllm.com/desktop/) with a model installed
- A Claude plan that includes Claude Code, or a ChatGPT account for Codex

Tested with an RTX 5090, Qwen4-35B-A3B, Basalt engine 0.11.0, OpenCode 2.6.7, Claude Code 2.1.358 and Node.js 26. Using Codex as the orchestrator is set up but has not been tested end to end.

## Setup

### 1. Install the tools

Run these in PowerShell:

```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Close and reopen the terminal, then:

```powershell
npm install -g @opencode/cli
irm https://claude.ai/install.ps1 | iex
```

If you use the terminal inside VS Code, close VS Code completely and open it again after installing anything. Otherwise it will not find the new commands.

Check that all four print a version number:

```powershell
node --version
git --version
opencode --version
claude --version
```

### 2. Start Basalt and check its settings

Open Basalt Desktop, load a model, and keep the app open. Closing it stops the model.

Compare your Basalt config and log with `opencode.jsonc`:

| In Basalt | In `opencode.jsonc` | Default here |
|---|---|---|
| `alias` in the config | the model name, in **two** places: `"model"` and under `"models"` | `qwen4` |
| port in the log line `ready http://127.0.0.1:...` | `baseURL` | `18080` |
| `max-context` in the config | `limit.context`, a bit lower than Basalt's value | `200000` |
| the generated `engine.key` file | `apiKey` | read automatically |

A coding agent needs a large context. Basalt's own default of 8192 is too small; use at least 65536.

### 3. Test the local model

Download this repository, open a terminal in its folder, and run:

```powershell
opencode run --auto "Create hello.js that prints hi, then run it with node"
```

It works if the output shows **`> build · qwen4`** (your model's alias) and `hi`.

> [!WARNING]
> If you see another name, such as `big-pickle`, OpenCode did not find `opencode.jsonc` and used a **cloud** model instead. Make sure you are in the folder that contains `opencode.jsonc`.

### 4. Test dispatching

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

You should see `exit code 0`, then `dispatch works`. Clean up with:

```powershell
Remove-Item hello.js, greet.js, .orders\test*
```

## Use it in your own project

Set the two paths, then run the whole block. Existing files are skipped, not overwritten.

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

If `AGENTS.md` or `CLAUDE.md` was skipped, merge the contents by hand. The project must be a git repository with at least one commit, because reviews rely on `git diff`.

## Daily use

1. Open Basalt Desktop and wait for the model to load.
2. Open a terminal in your project folder.
3. Run `claude` and describe what you want.

A prompt that works well:

```text
Goal: add an optional maxLength parameter to slug.js that cuts at word boundaries
Scope: only slug.js and slug.test.js
Done when: node --test slug.test.js passes, without editing existing tests

Split this into tasks and dispatch them to the local model. Do not write the code yourself.
Show me the task list first.
```

To confirm that the local model did the work, look for your model's alias in the logs:

```powershell
Select-String -Path .orders\*.log -Pattern "qwen4" -List
```

### Use Codex instead of Claude

```powershell
npm install -g @openai/codex
codex
```

Sign in with ChatGPT and trust the folder, or the dispatch rule will not load. Do not run Claude Code and Codex in the same project at the same time.

## Files

| File | Purpose |
|---|---|
| `AGENTS.override.md` | Rules for the orchestrator, shared by Claude Code and Codex |
| `CLAUDE.md` | One line that imports the file above |
| `AGENTS.md` | Rules for the local model |
| `opencode.jsonc` | Connects OpenCode to Basalt and blocks risky commands |
| `dispatch.mjs` | Sends a work order to the local model and prints the end of the log |
| `.claude/settings.json` | Lets Claude Code dispatch without asking each time |
| `.codex/rules/worker.rules` | Lets Codex dispatch outside its sandbox |

Work orders and logs are written to `.orders/`, which git ignores.

`AGENTS.md` must stay. Without it, OpenCode reads `CLAUDE.md`, and the local model believes it is the orchestrator.

## Troubleshooting

| Problem | Fix |
|---|---|
| `npm` or `claude` is not recognized | Reopen the terminal; in VS Code, restart the whole app |
| Cannot connect | Open Basalt Desktop, wait for the model to load, and check the port |
| `missing or wrong API key` | Check the path to `engine.key` in `opencode.jsonc` |
| `request exceeds the context window` | Raise `max-context` in Basalt, or lower `limit.context` |
| Claude writes the code itself | Restart Claude in the project folder, and tell it to dispatch |

## Safety

The local model runs with `--auto`: it edits files and runs commands without asking. The deny rules in `opencode.jsonc` prevent common mistakes, but they are **not a sandbox**. Commit your work often, and use a container for anything sensitive.

Never commit `engine.key`, `.env` files or the `.orders/` folder.
