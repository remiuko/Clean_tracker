---
name: release-check
description: Use when Clean Tracker changes are ready to release, merge or deploy, or when asked to bump the cache version, check offline files or confirm a change is safe to ship.
---

# Release check

Stale version numbers leave people on old files or break offline use. Preparing a release does not include merging or deploying; do those only if asked.

## 1. Audit versions

Run `git fetch origin main`, then:

```
python3 .claude/skills/release-check/check.py
```

It is read-only and covers committed, uncommitted and new files. With no runtime files changed, no bump is needed: go to step 2.

## 2. Fix what it reports

- Raise `VER` in `sw.js` by one, once per release, for any runtime change including HTML-only ones.
- Set `?v=` to the new `VER` number for every changed script or stylesheet, everywhere it is referenced: `index.html`, `SHELL`, and `import()`, `import`, `Worker` or `importScripts` calls in `js/`.
- Bumping a number inside a JS file changes that file, so it needs a bump too. Rerun the audit until it prints OK.
- Leave versions of unchanged files alone; the service worker reuses their cached copies.
- New startup files go in both `index.html` and `SHELL`, in load order.

## 3. Test

Run the focused tests for the change first (see CLAUDE.md). Then run `npm test` once, serially. It stops at the first failure; after a fix, rerun only the failed command, then `npm test` once more. Docs-only changes need no tests.

`npm test` omits `editions`, `weather`, `sky`, `visual`, `taste`, `constellation`, `reviews` and other feature suites in `tests/`. Run the matching one yourself.

If a dependency is missing, see "Local reliability checks" in `STRUCTURE.md`. Never skip or weaken a test to get a pass.

## 4. Report

Keep it short: old and new `VER`, files bumped, tests passed, failed or not run with the reason, and whether it is ready. Pushing to `main` deploys the site, so say so before any merge.
