# Uma Story Authoring (retired)

**This repo is retired.** The three books moved to the **story home**: the private sibling folder `uma-story` (not git)
and its versioned cloud copy, `gs://uma-platform-content/uma-story/`. Read them in the **story viewer**, which replaces
this repo's Story Sandbox:

| | |
|---|---|
| Get the books | `node tools/story-viewer/sync.mjs pull` in the sibling uma-platform checkout |
| Read them | `node tools/story-viewer/serve.mjs` in uma-platform, then http://127.0.0.1:4329; signed in, https://uma-platform.web.app/story |
| Send a change | `node tools/story-viewer/sync.mjs push` |
| How it all fits | uma-platform's `docs/ecosystem/story-authoring.md` |

The creative canon is the private sibling `uma-canon` workspace, read in the canon viewer (http://127.0.0.1:4328).

## What's still here

- `content/` (git-ignored): links. `content/<game>` points at `uma-story/books/<game>`, so an old path in a gate or
  packet still lands on the one copy. `content/canon` points at uma-platform's book tools, and the roster handoff the
  books' gates read stays here.
- The old Sandbox readers (`farm/`, `quest/`, `cyberpunk/`, `hub.mjs`), kept for reference. `pnpm canon:check-books`
  still checks the three cast registers against the neutral feed.

Commit nothing new here. No story text, names or art ever go in git.
