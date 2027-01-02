# Clean Tracker

These rules are for every AI tool that edits this repository: Claude, Gemini, Codex and any other. Change them here only. `CLAUDE.md` and `GEMINI.md` point to this file.

Offline-first manhwa tracker. Plain HTML, CSS and JavaScript with no build step. Pushing to `main` deploys to GitHub Pages.

Read only the relevant section of `STRUCTURE.md` (file map, module contracts, Plugin Lab). `CLASH.md` covers ranking and rating saves.

## Protect user data

- The library lives in the browser (IndexedDB and local storage). Never clear it, rename saved keys or drop fields. Preserve covers, reviews and ratings through upgrades and backups.
- Test with synthetic data in disposable browser profiles.
- Sync (`js/screens/sync/`) keeps one library on several devices through the person's Dropbox. Its rules are agreed with them and tested in `tests/sync-combine.mjs`. Don't change a rule without asking. When an older version could damage what a newer one saves, raise `FORMAT` in `sync.js`.
- Anything new that devices should share registers itself with `shareData` (`js/core/shared-data.js`). A new title field only needs adding to `FIELDS`.

## One folder per part

Find the folder first, and keep the whole change inside it.

| To change | Edit only |
|---|---|
| a theme | `js/themes/<name>/`: `theme.js` has the colours, `theme.css` the look and button layout |
| an effect or background | `js/visuals/<name>/` |
| one screen | `js/screens/<name>/`: its code and its `<name>.css` |
| a button several screens share | `css/core/buttons.css` |
| dialogs and panels | `css/core/windows.css` |

- To add an effect or theme, run `node tools/new.mjs canvas "Name"`, `shader "Name"` or `theme "Name"`, then edit the new folder. `canvas` draws lines and shapes, `shader` draws clouds, water and light. Without a command line, copy the files in `tools/starters/` and add the name to `list.js` yourself.
- To remove a theme, effect or background, delete its folder and its line in `list.js`. Nothing else needs editing.
- See and time effects in the tracker under Plug-ins → Plugin Lab. `python3 tests/visual_check.py` fails when one is too slow.
- Every selector in a `theme.css` starts with that theme, such as `html[data-skin='comick']`.
- Never fix a look by adding a stronger rule in another file. Change the rule that sets it.
- No new patch, fix or override files. Don't put styles in scripts.
- `node --test tests/separation.mjs` fails when one part reaches into another. Fix the code, don't add to its list.
- Leave files you were not asked to change as they are, and don't regenerate or reformat whole files.

## Code rules

- Most scripts are plain scripts sharing globals, so load order in `index.html` matters. Lazy-loaded features such as `plugin-lab.js` are ES modules.
- CSS order matters too: later files override earlier ones.
- Put new code in the folder for its part (see “Where things go” in `STRUCTURE.md`). Only the folder that declares a variable may replace it; `node --test tests/separation.mjs` checks this.
- Fix code in the file that owns it, not in a new patch layer.
- Change which titles are in the library only with `addTitle`, `removeTitles`, `replaceTitle` or `replaceLibrary`, then `save()`. Never assign `list`.
- React to library edits with the `shelf-change`, `shelf-draw` and `shelf-page` events. Do not reassign `save`, `draw` or `page`.
- Subscribe to Showcase changes with `scOnChange(fn)`. Do not reassign `scApply` or `scSetTpl`.
- Keep the existing look, themes and custom layouts unless asked to change them.
- Respect reduced motion, touch and small screens. Clean up listeners, workers, animation frames and object URLs.

## Versions

Runtime changes need a new `VER` in `sw.js` and matching `?v=` numbers. `node tools/bump.mjs` sets them all. Files in `js/visuals/` and `js/themes/` share the version in their `list.js`. Run `python3 .claude/skills/release-check/check.py` before release. It lists anything missed.

Work on a branch and open a pull request. GitHub's tests must pass before it goes to `main`.

## Tests

Run the smallest relevant check while working, and `npm test` once before release:

- Any JS: `node --check <file>`
- Startup or offline: `python3 tests/launch.py`, `python3 tests/pages_upgrade.py`
- Library: `python3 tests/library.py`
- Anything in `js/screens/`: `python3 tests/screens.py`
- Storage or backup: `python3 tests/protection.py`, `python3 tests/backup_roundtrip.py`, `python3 tests/dropbox_backup.py`, `python3 tests/two_tabs.py`, `python3 tests/title_ids.py`, `python3 tests/covers.py`
- Themes: `python3 tests/editions.py`
- Effects and backgrounds: `node --test tests/visuals.mjs`, `python3 tests/performance.py`, `python3 tests/visual_check.py`, `python3 tests/effects.py`, `python3 tests/weather.py`
- Sync: `node --test tests/sync-combine.mjs`, `python3 tests/sync_devices.py`
- Plugin Lab: `python3 tests/plugin_lab.py`
- Other features: the matching file in `tests/`

Browser tests need Python Playwright and Chromium.
