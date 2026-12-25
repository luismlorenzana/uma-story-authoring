# Story authoring rules

Read and follow AGENTS.md before any repository work. Its owner-private art restrictions apply to Claude and
all other AI sessions, across local storage, other repos, cloud URLs, browsers, archives and caches.

This repo is retired: the books live in the story home, `../uma-story`, read in uma-platform's story viewer (http://127.0.0.1:4329). Start with the [Original Uma canon](http://127.0.0.1:4328/#/heroines/original-art-and-story) and [adult Heroine roster](http://127.0.0.1:4328/#/roster) in the private sibling uma-canon workspace, read in the canon viewer.

Never view, search, render, OCR, attach or extract metadata/text from private images, prompts, editing notes,
generation histories or actual approval records. Never inspect owner-private/, owner-only/, private-variants/,
private-art-outbox/, art-private/, files containing .private., or the old personal studio. Keep private game
views off during agent work. Normal story references and views use normal art only.

Only the documented count-only private-art commands in uma-art-authoring may transfer private files opaquely
on the owner's instruction. Never invoke its owner-only command on real data. No private creative material may
enter git, a story pack, agent context, logs or screenshots. These rules do not establish OS access control.

## Where a session may read

- **Read only the eight Uma folders,** side by side in the workspace: uma-farm, uma-quest, uma-cyberpunk,
  uma-platform, uma-canon, uma-story, uma-art-authoring and uma-story-authoring. Nothing else in the workspace (the
  dormant uma-rpg, uma-racer and uma-puzzle included) and nothing else on the computer: not the home folder, Desktop,
  Documents, Downloads or another drive. Claude Code's own session files (scratchpad, plans, this project's tool
  results) stay open, and a git worktree of one of the eight counts as that folder.
- **Never read commit history,** in any repo: no `git log`, `git show`, `git blame`, `git reflog`, `git rev-list` or
  `git cat-file`, no old file versions (`git show <rev>:<path>`, `git diff HEAD~3`, `git checkout <ref> -- <path>`),
  nothing under `.git/`, and no GitHub commit lists, on the web or through `gh api`. See current work with
  `git status`, `git diff` and branch names, and a pull request's change with `gh pr diff`.
- **Both are enforced.** `.claude/hooks/guard.mjs` runs before every file, shell and web tool. It refuses a path
  outside the eight folders, a history command, a Ranker folder and an owner-private folder, and `.claude/settings.json`
  denies the history commands as well. A refusal is final: don't reach the same thing another way. If a task truly
  needs something outside, tell the owner. The guard's source and tests are uma-platform's `tools/claude-guard/`, and
  `node tools/claude-guard/install.mjs` there copies it into all eight folders.
