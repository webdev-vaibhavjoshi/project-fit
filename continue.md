CONTINUE the NutriTrack AI production build.

1. Read /workflow.txt first, then CONVENTIONS.md, DESIGN_SYSTEM.md, docs/ARCHITECTURE.md, docs/DATABASE.md, docs/SYNC.md, docs/SECURITY.md, GUIDE.md and docs/SCREEN_MAP.md.
2. Run `git status` and `git log -5`. If files are half-finished or `pnpm check` fails, fix or revert only that first.
3. Resume at "RESUME INSTRUCTIONS" and "CURRENT TASK" in workflow.txt. Do not redo completed tasks, and do not change decisions listed under DECISIONS unless you write a new ADR.
4. Follow all rules from the master prompt: one code pattern, one design language (screens-designs/), strict layering, security rules, comments, reusable components, no TODO stubs.
5. After EVERY completed task: pnpm check, update workflow.txt, git commit.
6. If you approach a limit: finish safely, update workflow.txt, commit, and print "PAUSED. Use the continue prompt."
   Print a 5-line status (phase, current task, last completed, next, blockers), then continue working.
