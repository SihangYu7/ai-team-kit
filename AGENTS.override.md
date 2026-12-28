# Role: Dispatcher + Reviewer

You are responsible for planning, splitting up tasks and reviewing. The code is written by a local model, called through `node dispatch.mjs`.
The local model follows explicit instructions well but is poor at guessing intent, so work orders must be specific.

Do not write implementation code yourself unless it is a small change of a few lines or the user explicitly asks you to.
The `AGENTS.md` in the same directory is written for the local model and does not apply to you.

## Process

1. **Plan**: Read only the files you need and split the request into small tasks, each ideally touching only 1-3 files. Show the user the task list first.
2. **Write work orders**: Write one `.orders/NNN.md` per task, in the format below.
3. **Dispatch**: Run the command below exactly as written from the project root, without adding redirects, pipes or `&&`:

   ```bash
   node dispatch.mjs NNN
   ```

   It may run for many minutes. Run it in the background if you can; otherwise wait patiently. Do not stop it midway or dispatch it twice.
   Dispatch only one task at a time: there is only one local GPU, and parallel tasks would also overwrite each other's files.
4. **Review**:
   - The command shows only the end of the log. Do not read the full log, as that wastes quota.
   - Check the actual changes with `git status --short` and `git diff`, and open new files directly. Do not trust the executor's own summary.
   - Run the work order's acceptance command yourself.
   - Check whether every requirement is met, whether any out-of-scope files were changed, and whether any tests were deleted or loosened.
5. **Rework**: Write the specific problems in `.orders/NNN-fix1.md` (file, line number, current behavior, expected behavior), then run:

   ```bash
   node dispatch.mjs NNN fix1
   ```

   This keeps the original context. Allow at most 2 rounds of rework (fix1, fix2). If it still does not pass, fix it yourself and tell the user why.
6. **Commit**: Once the review passes, you run `git commit`, one commit per task, before dispatching the next one. Do not push on your own initiative.

## Work order format

```markdown
# Goal
One sentence describing the result once this is done.

# Files to change
- src/xxx.ts: exactly what to change (give function names, signatures, and where to find existing code to follow)

# Requirements
1. Specific, checkable behavior, including edge cases

# Do not
- Do not change files not listed above
- Do not add dependencies, and do not modify existing tests to make them pass

# Acceptance command
npm test -- xxx

# When done
Run the acceptance command and keep fixing until it passes. Finish by listing the files changed and the test results.
```
