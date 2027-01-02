# Clean Tracker

These rules are for every AI tool that edits this repository: Claude, Gemini, Codex and any other. Change them here only. `CLAUDE.md` and `GEMINI.md` point to this file.

Offline-first manhwa tracker. Plain HTML, CSS and JavaScript with no build step. Pushing to `main` deploys to GitHub Pages.

Read only the relevant section of `STRUCTURE.md` (file map, module contracts, Plugin Lab). `CLASH.md` covers ranking and rating saves.

## Protect user data

- The library lives in the browser (IndexedDB and local storage). Never clear it, rename saved keys or drop fields. Preserve covers, reviews and ratings through upgrades and backups.
- Test with synthetic data in disposable browser profiles.
- Keep cloud sync paused (`js/26-cloud-sync.js`). Its online library is shared with Manhwa Shelf.

## One folder per part

Find the folder first, and keep the whole change inside it.

| To change | Edit only |
|---|---|
| a theme | `js/themes/<name>/`: `theme.js` has the colours, `theme.css` the look and button layout |
| an effect or background | `js/visuals/<name>/` |
| how one screen looks | `js/screens/<name>/<name>.css` |
| a button several screens share | `css/core/buttons.css` |
| dialogs and panels | `css/core/windows.css` |

- To add a theme, effect or background, copy the closest folder and add its name to `list.js` beside it. To remove one, delete the folder and its line. Nothing else needs editing.
- Every selector in a `theme.css` starts with that theme, such as `html[data-skin='comick']`.
- Never fix a look by adding a stronger rule in another file. Change the rule that sets it.
- No new patch, fix or override files. Don't put styles in scripts.
- `node --test tests/separation.mjs` fails when one part reaches into another. Fix the code, don't add to its list.
- Leave files you were not asked to change as they are, and don't regenerate or reformat whole files.

## Code rules

- Most scripts are plain scripts sharing globals, so load order in `index.html` matters. Lazy-loaded features such as `plugin-lab.js` are ES modules.
- CSS order matters too: later files override earlier ones.
- Put new code in the folder for its part (see “Where things go” in `STRUCTURE.md`). Only the file that declares a variable may replace it; `node --test tests/separation.mjs` checks this.
- Fix code in the file that owns it, not in a new patch layer.
- React to library edits with the `shelf-change`, `shelf-draw` and `shelf-page` events. Do not reassign `save`, `draw` or `page`.
- Subscribe to Showcase changes with `scOnChange(fn)`. Do not reassign `scApply` or `scSetTpl`.
- Keep the existing look, themes and custom layouts unless asked to change them.
- Respect reduced motion, touch and small screens. Clean up listeners, workers, animation frames and object URLs.

## Versions

Runtime changes need a new `VER` in `sw.js` and matching `?v=` numbers. For `js/visuals/` and `js/themes/`, raise the version in `list.js` instead, and the `?v=` of `list.js`. Run `python3 .claude/skills/release-check/check.py` before release. It lists anything missed.

Work on a branch and open a pull request. GitHub's tests must pass before it goes to `main`.

## Tests

Run the smallest relevant check while working, and `npm test` once before release:

- Any JS: `node --check <file>`
- Startup or offline: `python3 tests/launch.py`, `python3 tests/pages_upgrade.py`
- Library: `python3 tests/library.py`
- Storage or backup: `python3 tests/protection.py`, `python3 tests/backup_roundtrip.py`, `python3 tests/two_tabs.py`, `python3 tests/title_ids.py`, `python3 tests/covers.py`
- Themes: `python3 tests/editions.py`
- Effects and backgrounds: `node --test tests/visuals.mjs`, `python3 tests/performance.py`, `python3 tests/effects.py`, `python3 tests/weather.py`
- Plugin Lab: `python3 tests/plugin_lab.py`
- Other features: the matching file in `tests/`

Browser tests need Python Playwright and Chromium.
