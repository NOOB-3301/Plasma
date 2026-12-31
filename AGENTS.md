# Working on Plasma

Read `docs/design.md` first. Then, before writing Blood, read the skill for the pinned version:
`~/.blood/default/share/skill/SKILL.md`, `references/language.md` and `references/traps.md` there, and
`blood guide <topic>`. Put `export PATH=$HOME/.blood/bin:$PATH BLOOD_JOBS=2` in each shell command.

## Rules

- **From scratch.** Don't copy or port code from other projects. Specs, papers and your own knowledge of
  how things work are fine. Only Blood's `std` and official `pkg/*` packages may be dependencies.
- **Unsupported is an error, never a guess.** See the rule in the design.
- Speed matters most in: `js` (interpreter, property access, calls, allocation), style matching,
  layout, and DOM calls. Avoid hidden clones (`traps.md`), prefer index arenas and borrowed views.
- Safe Blood only. No `ffi`, no `std.Unsafe` unless the design says so.
- Tests sit beside the code in `*_tests.blood`. Test behaviour, including the odd cases a spec names.
  Never weaken or delete a test to get green.
- Doc comments say what a thing is for and what surprises; no history, no names of tools or models.
- Keep files under about 1,500 lines, one topic each.

## Git

- You work in your own worktree and branch, and own the paths your task names. Need a change elsewhere?
  Make it small, and mention it in your final report.
- Commit often. To deliver: `git fetch . && git rebase main`, run `blood check` and your package's tests,
  then from your worktree run `tools/land.sh`, which fast-forwards `main` to your branch. If it refuses
  because `main` moved, rebase and retry. `main` must always build.
- No generated binaries, downloads or `node_modules` in git.

## The machine

4 cores and 15 GB are shared by several workers. Use `BLOOD_JOBS=2`, run only the tests you need, stop
background processes you started (by id), keep any command under two minutes, and put scratch
files in `/tmp/<your-task-name>/`. Never use `pkill` or `killall`.
