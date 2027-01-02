# Manhwa shelf - file structure

index.html          markup only (nav, library, showcase, dialogs) + the tiny inline error handler
sw.js               service worker (bump VER on every deploy; list every css/js file in SHELL)
manifest.json       unchanged
IMG_0708-0710.png   unchanged

## Where things go

One folder per part. Find the folder, and keep the whole change inside it.

| Part | Folder | Holds |
|---|---|---|
| Core | `js/core/` | library data and saving, pictures, shared events, the shared effects loop |
| Screens | `js/screens/<name>/` | one screen: its state, drawing and styles |
| Visuals | `js/visuals/<name>/` | one effect or background: drawing, still fallback, menu button, slider names, sharpness |
| Themes | `js/themes/<name>/` | one theme: colours, artwork, styles and button layout |
| Plugins | their own repository | opened from the Plug-ins page |

Rules between parts:

- A file may read another part's variables, but only the folder that declares a variable may replace it (in `js/core/`, only the file). Anything else calls a function there, or listens for an event.
- `tests/separation.json` is the full list of places where one part still reaches into another: replaced variables, changed objects, files that need each other, settings saved by several files, styles written inside scripts, style files that cover an area, and `!important` counts. Each entry is `to fix`, or the reason it stays.
- `node --test tests/separation.mjs` fails on anything new. After fixing entries, run `node tests/separation.mjs --prune` to take them off.

Styles load in the order listed in `index.html`, and later files override earlier ones, so keep that order.
Scripts load in the order listed in `index.html`. They share globals, so keep that order too.

## Styles

Each screen's styles are in its own folder, next to its code: `js/screens/<name>/<name>.css`. To restyle one screen, edit that file only.

| File | Holds |
|---|---|
| `css/core/base.css` | colours, text and page layout that every screen uses |
| `css/core/buttons.css` | buttons, tabs, chips, tags and form controls that several screens share |
| `css/core/windows.css` | dialogs, panels and their glass or solid surfaces |
| `css/core/shared.css` | the few rules that cover several screens on purpose |
| `js/screens/<name>/<name>.css` | one screen: `library`, `title-page`, `navigation`, `showcase`, `edit-form`, `reviews`, `settings`, `rankings`, `insights`, `data`, `customizer`, `taste-genome`, `title-graph`, `visual-search` |
| `js/screens/reviews/shared.css` | review cards, which also show on the title page |

- A button used on one screen belongs to that screen. Move it to `buttons.css` only when a second screen needs it.
- Change a rule where it is. Don't add a second rule elsewhere to override it.
- `node --test tests/separation.mjs` fails when a file starts styling another screen, or gains `!important`.

## Library data

`list` holds every title. Read it anywhere. Edit a title's fields, then call `save()`. To change which titles are in it, use `addTitle(title, position)`, `removeTitles(positions)`, `replaceTitle(position, title)` or `replaceLibrary(titles)`, then `save()`. `storeLibrary(titles)` writes first and changes the screen only if that worked.

- `shelf-library-replaced` fires when the list is a new array. Use it to update anything that holds positions.
- `holdUpdates(check)` makes changes from other tabs wait while `check()` is true, for example during an import.
- `onUpgrade(keep)` registers what keeps a copy before the saved format changes.
- Check with `python3 tests/change_event.py`, `two_tabs.py`, `protection.py`, `backup_roundtrip.py` and `title_ids.py`.

## js/
- core/ (loads first, in this order; nothing here belongs to one screen)
  - isolate.js (keeps saved names apart from Manhwa Shelf; must run before anything touches storage)
  - helpers.js (constants, scores, dates, search, small charts; keeps no state)
  - address.js (title page addresses)
  - motion.js, effects-loop.js (shared movement, and the one loop that draws every effect)
  - library-merge.js (permanent title IDs, and the three-way merge used when several tabs are open)
  - library-record.js (`clean`: reads any saved or imported title into the current shape)
  - status.js (`warn`, and the sync button's state through `syncState`)
  - pictures.js (title covers load on demand: add `<img data-cover="key">` for the full picture, or call `loadCover(key)`, `loadThumb(key)` and `hasCover(key)`. Don't read `covers[key]` for a title, it may not be in memory. Check with `python3 tests/covers.py`)
  - library-data.js (the only file that loads, replaces and saves the list of titles, see below)
  - preferences.js (`PREFS.get(name)` and `PREFS.put(name, value)` for display choices)
  - icons.js, number-boxes.js, shown.js (which buttons and features are hidden; fires `shelf-shown`)
  - popups.js, windows.js (closing, moving and resizing every dialog), announce.js (screen readers, shortcuts, storage warning)
  - plugins.js (starts and stops the optional views)
- screens/, see the next table
- vendor/ (third-party code served from this site, one folder per version with its licence: Fuse, Sortable, read-excel-file and the effect libraries)
- visuals/ (effects and backgrounds, see below)
  - A new engine calls `effectLoop.create({draw, resize, interval})`, then `watch(host)`, `start()` and `stop()`. Do not call `requestAnimationFrame` yourself. Size its canvas with `effectScale(type,w,h)*effectLoop.scale`.
  - High performance means better looking. It reaches effects through `effectScale`, `effectRate` and `effectDetail`, and CSS through `html.high-quality`. Check with `python3 tests/effects.py`.

## Screens (js/screens/)

| Folder | Files |
|---|---|
| `library/` | `library.js` (filters, sorting, pages, cards), `selection.js` (ticking titles and the bulk bar), `shelves.js` (rankings, continue reading, up next), `sorting.js` (My order), `saved-views.js`, `trackers.js`, `catalogue-sync.js` (sync button), `chapter-check.js`, `return-to-place.js`, `home-order.js` (order of the library's sections) |
| `title-page/` | `title-page.js`, `overview.js`, `lightbox.js`, `layout-editor.js`, `title-links.js` (related titles, on demand) |
| `edit-form/` | `edit-form.js` (the form and cover frame), `title-hub.js` (its tabs), `anilist.js` (search in the title box), `find-title.js` (Find on AniList), `find-covers.js` (other cover and novel sources) |
| `reviews/` | `reviews.js`, `studio.js` (the Reviews page and editor), `draft.js`, `ratings.js` |
| `showcase/` | `images.js`, `slider.js`, `colours.js`, `panel.js`, `match-page.js`, `add-images.js`, `colour-math.js`, `weather.js`. On demand: `weather-particles.js`, `focal-worker.js` with `atmosphere.js` and `panel-lights.js` |
| `data/` | `import.js`, `list-import.js` (AniList and MyAnimeList lists), `export.js`, `full-backup.js`, `dropbox.js` (the connection, also used by sync), `dropbox-backup.js`, `backup-reminder.js`, `rating-saves.js`, `reading-log.js` (also the undo bar), `duplicates.js`, `anilist-update.js` |
| `sync/` | one library on several devices: `combine.js` (the rules, plain data only), `changes.js` (when each detail changed, and by whom), `sync.js` (exchange with Dropbox), `window.js` |
| `settings/` | `settings.js` (account menu, settings pop-up, pages under My profile), `theme.js` (applies and picks the theme), `visibility.js` (Buttons & features), `rows.js` (shared row and choice buttons) |
| `plugins/` | `plugins.js` (the Plug-ins and Reviews pages, and the list of views) |
| `navigation/` | `navigation.js` (top bar links), `header.js`, `sync-button.js` |
| `profile/` | `profile.js`, `collections.js` |
| `rankings/`, `trends/`, `insights/`, `customizer/` | one file each, and `insights/tracker-insights.js` for the optional view |
| `calendar/` | `calendar.js`, the Calendar page, loaded when opened. It reads `savedReleases()` from `library/catalogue-sync.js`: release days per AniList id, kept on this device and never in the titles |
| `activity/` | `record.js` notes what was read, moved, added and reviewed (shared between devices as `activity`). `activity.js`, the Activity page, loaded when opened |
| `taste-genome/`, `title-graph/`, `visual-search/`, `plugin-lab/` | optional views, loaded when opened |

To change a screen from another part, call one of these:

| Call | Does |
|---|---|
| `redraw()` | draws the library and the open page again |
| `setLibraryView({tab, rated, onlyNew, pickNext, so})` | changes filters or sort, then call `redraw()` |
| `clearSelection()`, `stopSelecting()` | unticks titles, or leaves selecting |
| `showInsights(on)` | turns the insight figures on |
| `dropDraft()` | forgets the review being written |
| `SHOWN.toggle(id)`, `SHOWN.hidden(id)` | hides or shows a button |
| `showcaseColours()` | the palette on show |
| `APPEARANCE.name()`, `APPEARANCE.mode()` | the theme in use. `shelf-theme` fires when it changes |
| `HOME.setHidden(keys)`, `HOME.setOrder(keys)` | library sections |
| `dispatchEvent(new Event('shelf-open-plugins'))` | opens the Plug-ins page |
| `effectLoop.busyWhile(check)` | slows effects while `check()` is true |

Checks: `tests/screens.py`, `library.py`, `reviews.py`, `phase1.py`, `gestures.py`, `looks.py`, `imports.py`, `covers.py`, `catalogue_sync.py`, `release_calendar.py`, `activity.py`.

## Effects and backgrounds (js/visuals/)

Each one is a folder, and everything about it is in that folder: drawing, artwork, still fallback, menu button, slider names and sharpness.

- To change one, edit its folder. To add one, make a folder with a `visual.js` and add its name to `list.js`. To remove one, delete the folder and its line. The menu, sliders, offline files and quality setting follow on their own. Anyone who had a removed one selected gets the first in the list.
- Raise `VISUALS_VERSION` in `list.js`, and the matching `?v=` numbers in `index.html` and `sw.js`, when any file in `js/visuals/` changes.
- `engine/registry.js` explains what goes in a `visual.js`. Ids are saved in people's settings and palettes, so never change or reuse one.
- Copy the closest existing one: `warp` or `lava` for a 2D canvas, `fluid` or `eclipse` for a shader, `sand-dunes` for a painting that recolours, `rain` for one that brings its own engine.
- Pausing, frame rate, quality, clean-up and palette fades are shared. Don't call `requestAnimationFrame`.

| engine/ file | Does |
|---|---|
| `registry.js` | the register, and what each setting in a `visual.js` means |
| `controls.js` | sliders, the Animate setting, and picking the engine to draw with |
| `canvas.js`, `shader.js`, `landscape.js` | draw each kind. The comment at the top of each explains its options |
| `light.js`, `colour.js`, `grade-worker.js` | lighting and recolouring for paintings |

`node tools/new.mjs canvas|shader "Name"` starts a working effect from `tools/starters/`. `node tools/bump.mjs` sets the versions.

`VISUALS.host` is where effects draw: the Showcase, or the Plugin Lab while `FX.preview(id,element)` has lent it out. `FX.preview()` gives it back. `effectLoop.measure(ms)` times what is running.

Check with `node --test tests/visuals.mjs`, `python3 tests/visual_check.py` (speed limits, Lab preview, starters), then `python3 tests/performance.py`.

## Themes (js/themes/)

Each one is a folder, and everything about it is in that folder: colours, artwork, fonts, window style and button layout.

- To change one, edit its folder. To add one, copy the closest folder and add its name to `list.js`. To remove one, delete the folder and its line. The picker, offline files and light and dark modes follow on their own. Anyone using a removed theme gets Main.
- Raise `THEMES_VERSION` in `list.js`, and the matching `?v=` numbers in `index.html` and `sw.js`, when a script or style file in `js/themes/` changes.
- `registry.js` explains what goes in a `theme.js`. The name and the folder name are in people's settings, so never change them.

| shared/ file | Does |
|---|---|
| `all.css` | the backdrop, light mode, and the shapes every theme starts from |
| `catalogue.css` | the parts Apex 07, Vespers, Nocturne, Renaissance and Transit share |
| `painted.css` | paintings behind the page, for Ukiyo-e, Vespers, Nocturne and Renaissance |
| `picker.css` | the theme picker |

These themes change button layout as well as colour, in their own `theme.css`:

| Theme | Layout it changes |
|---|---|
| Apex 07 | folder tabs follow a race circuit, and rankings look like a timing board |
| Ukiyo-e | folder tabs hang from a fishing rod |
| Transit | folder tabs are stops on a rail line |
| Renaissance | a framed index above the library and a Roman-numeral rail on wide screens. Three paintings (`pictures` in its `theme.js`) |
| Nocturne | frosted bars and cards |
| Vespers | diamonds between folder tabs, and the heading buttons change order |
| PS1 CRT | desktop menu with the Workspace button in it, and boxed groups in Settings |
| GitHub | underlined tabs |
| Comick, Main | tab shape and spacing |

PS1 CRT sits in the `desktop` layer and window styles in `window-material`. `css/core/base.css` sets their order.

The Ukiyo-e pictures are resized from Katsushika Hokusai’s [Under the Wave off Kanagawa](https://www.metmuseum.org/art/collection/search/45434), The Metropolitan Museum of Art, public domain. Check with `python3 tests/editions.py`.

## Rules of thumb
- New feature: put its code and styles in `js/screens/<name>/`, add the <link>/<script> to index.html, add both to SHELL in sw.js, bump VER.
- Fixing something: edit the file that owns it.
- Scripts are plain (non-module) scripts: top-level const/let/function are shared across files.

## Module contracts
- Library changes: every edit calls `save()`, which redraws once. React with `addEventListener('shelf-change' | 'shelf-draw' | 'shelf-page' | 'shelf-sync')`, described above `save` in js/core/library-data.js. Do not reassign `save`, `draw`, `page`, `insights` or `syncUI`. Check with `python3 tests/change_event.py`.
- Showcase changes: subscribe with `scOnChange(fn)` (js/screens/showcase/colours.js). Do not reassign `scApply` or `scSetTpl`.
- Run the relevant checks in `tests/` after a change, and `npm test` before release.
- Titles have a permanent `id` (`assignIds` in js/core/library-merge.js). Name a title by `id` in anything saved, and link to it with `titleLink(m)`. `routeIndex()` gives the position of the title in the address. Ranking history uses the same IDs.
- The library and settings from before IDs are kept once under `data/users/me/shelf/before-title-ids` (`FULLBACKUP.oldCopy()`).
- Changes from other tabs: listen for the `shelf-library-merged` window event (`detail.before`, `detail.after`). It may replace `list`, so don't keep title positions; title objects stay the same.
- A completed full backup fires `shelf-full-backup` on `window`.

## Local reliability checks

Use Node 20+, Python 3, Playwright and Chromium. Install the locked API dependencies with `npm ci --prefix _api`, then install Playwright with `python3 -m pip install playwright`. Install a system Chromium on PATH or run `python3 -m playwright install chromium`.

Run `npm test` from the root. The checks stop on the first failure. They cover JavaScript syntax, Node tests, Azure health registration, mocked Gemini reviews, local data protection, storage migration, offline startup, Pages-subpath cache upgrades, library interactions and rendering performance. The browser tests use isolated disposable contexts. To reproduce a failure, run the last printed command separately.

Run `python3 tests/pages_upgrade.py` to audit exact versioned startup URLs and simulate a service-worker cache upgrade plus offline reload under `/pages/demo/`. It uses 164 synthetic titles and no external service. Run `python3 tests/performance.py` for warmed 160-title sorting, filtering, pagination and section-navigation cycles. It prints elapsed time and DOM/resource counts; Chromium's optional JS heap value, when available, and DOM/resource counts are memory proxies, not total browser-process memory. Timings are informational, with no machine-specific latency assertion.

Latest focused Chromium results: `tests/pages_upgrade.py`, `tests/launch.py`, and `tests/library.py` passed; the startup audit found 63 matching local URLs and the offline upgrade retained all 164 synthetic titles. `tests/performance.py` passed 12 measured cycles after 2 warmups (8.474 s in this run), with DOM nodes steady at 2,598 and resource entries at 67. The optional JS heap estimate changed from 4,842,056 to 5,323,911 bytes; it is a browser-specific proxy, not total process memory. Timing and heap values vary by environment.

### View plugins

The tracker registers Reviews, Taste Genome, Title Graph and Tracker Insights
in `js/screens/plugins/plugins.js`. Existing routes and panel hosts stay there.
The reusable `js/core/plugins.js` has no dependency on tracker globals or storage.
Register a trusted loader with `CleanTrackerPlugins.register(id, load)`.
The first `render(id, host)` resolves the loader to a function taking
`(host, signal)`. Repeated renders can refresh the same host. Attach cleanup
to the signal for listeners, timers and ports. Call `deactivate(id)` on exit.
This cancels pending mounts and aborts the session, while keeping loaded code.
A failed loader can retry. A failed render aborts its own session.
This is a lifecycle API for trusted code, not a security sandbox.
Reviews still uses its existing startup script. The other three load on demand.

### Optional views and shared services

Settings → Plug-in settings controls Taste Genome, Title Graph and Tracker
Insights. Each defaults to on. The tracker persists these choices locally
under `shelf.ui.plugin.<id>` through the existing storage adapter. Reviews
is a core page. Turning a view off cancels its session and hides its navigation
item. Direct links offer a route back to settings.

The registry accepts a third registration argument, a factory taking the
session signal. The tracker passes the resulting version 1 API as the third
argument to the view. Call `theme()` for the current name and mode, and
`titles()` for a detached projection of title, status and reading progress.
Use `on('themechange', handler)`, `frame(callback)` and
`openDialog(label, contentNode)` for session-bound resources. Existing
first-party adapters retain their own data formats and read paths.

Measure frame rate samples requestAnimationFrame intervals for five seconds.
The last six samples stay in memory only. Each records the selected display
settings and whole-page performance, including any visible animation.
Compare the same page and device while changing one setting at a time.
Backgrounding the page cancels the sample.

Run `python tests/backup_roundtrip.py` to transfer a JSON backup between
isolated browser profiles and check rejection of malformed records.

### Plugin Lab (v210)

My Plugins jumps to the full gallery and clears the favourites filter. Lab controls inherit tracker button spacing, shape and text scale across the shadow boundary.

The top of the page, `js/screens/plugin-lab/visual-check.js`, previews and times the real effects and
backgrounds without changing the chosen one. The rest is the sandbox for imported experiments.

Open Plug-ins → Plugin Lab (`#data/lab`) or Settings → Plug-in settings →
Open Plugin Lab. The standard view switch disables it. All Lab modules
are in the offline shell and execute only when requested.

Select a starter and adjust speed and ink beside the preview. Give it a
name and choose **Save**, or choose a destination under **Use in tracker**
and confirm **Save & apply**. The **In use** section shows all five
destinations and their restore controls. Gallery and export are always
available. Only the drawing source and code-specific tools need **Edit code**.
Saving enables History, Save a copy and Delete.

Use **Import plugin** to review a standalone .js drawing or a version 1
.plugin.json file, then **Add to gallery** to create a separate local save.
Choose the drawing type for plain JavaScript. Its defaults are #9893ff and
1×. The file size limit is 512 KiB. Import validates the package structure,
without compiling code or checking its safety. Review code before running it.
Gallery Export uses the saved version. Export plugin in the editor includes
unapplied edits. Neither carries tracker data, local IDs, thumbnails, favourites
or activation settings. Check the source for personal information before sharing.

See [Lunar Tide](examples/Lunar-Tide.plugin.json) for a standalone example.
Version 1 requires exactly these fields. Use type effect, layout or chart,
speed 0.5, 1 or 2, a six-digit hex ink colour and a 1–60 character name.

```json
{"format":"clean-tracker.plugin","version":1,"name":"Ink","type":"effect","ink":"#9893ff","speed":1,"code":"function draw({ctx,w,h,accent}){ctx.fillStyle=accent;ctx.fillRect(0,0,w,h)}"}
```

Each example in `js/screens/plugin-lab/examples.js` provides one self-contained synchronous
`draw({ctx,w,h,t,accent,pointer,titles})` function. Coordinates are CSS pixels,
time is in seconds, pointer coordinates range from zero to one and accent
is a six-digit hex colour. Four fictional titles provide title, read and
scores (story, art, world, cast). The worker resets the canvas context before
each frame. Do not reference imports or outer variables inside draw.

Edit code and press Run or Ctrl/Cmd+Enter to restart. Download JS saves the
current function, including unapplied edits. Unsaved starter code lasts until you leave or reload the lab.

In Edit code, name an experiment and press Save. Open restores the code,
starter type, ink and speed without executing the saved code. Run it explicitly.
Update keeps up to 20 previous versions per save in a separate history store
in the same database transaction. Changes to name, ink, speed or source count.
Favourite toggles and unchanged updates do not. History starts with the first
update after the upgrade. In Edit code → History, select an earlier save to
compare with the current save, export that version alone or explicitly preview
its code. Restore version requires a clean editor and preserves the current
save in history. A changed drawing needs fresh approval before activation.
Save a copy and imports start independent histories. Deleting a save also
deletes its history. Exported packages contain one version only.
Delete asks for confirmation and leaves the code in the editor. Saves use a
separate local IndexedDB database, `clean-tracker-lab`, excluded from tracker
backups and sync. Writes check the loaded revision in the same transaction
to prevent stale edits or deletes from another tab. Clearing site data removes
these experiments. Download JS retains code only and does not install it.

Gallery lists local experiments, newest first. Star a card to include it in
Favourites. Saving captures a small image from the current successful preview
when its code matches the editor. Older saves and unrun drafts can have no
snapshot. Run and update to add one. Browsing cards never executes stored
code. Press a thumbnail to run a trusted drawing in a temporary preview,
or Edit to load its source without running it. Closing the preview releases
the temporary frame and resumes the editor's prior playback state.

Choose Apply as background, Apply to Showcase or Apply to covers on a saved Effect. Confirm
only trusted code. Each target remembers its own local ID and fingerprint
of the approved code, ink and speed in `ct.lab.background`, `ct.lab.showcase` or `ct.lab.covers`.
The tracker loads the effects on startup only when the Lab is enabled and a
selection exists. A changed drawing needs new approval. Each sandbox uses
sample data, follows tracker motion preferences and takes over after a
successful draw. Showcase displays the effect behind carousel images once
images are present and pauses animation off-screen.

The cover effect uses one sandboxed worker to draw a 192 × 288 bitmap.
`js/screens/plugin-lab/covers.js` copies it onto visible library cards at 24% opacity.
The worker receives no library artwork or metadata. Cards keep their original
images and controls. Animation pauses when no cards are in view.

Restore each effect independently in the Lab or Plug-in settings.
Disabling the Lab clears all selections. Removing or replacing an active
plugin stops its worker in other open tabs on the same origin. Reload those
tabs to start the replacement. Existing theme and Showcase
preferences remain intact.
Choose Apply to Insights on a saved Chart and open Tracker Insights in Clean
Tracker. The local chart sits above the external dashboard and can work
offline independently. Remove chart clears the selection (`ct.lab.chart`).
The dashboard must be enabled. Score prism supports the three chart modes.
Earlier saves retain their original code. Save the new starter for all modes.

Choose a title in Insights, then use Compare with to add up to three more.
Click a selected title’s × to stop its updates. The drawing receives only
synthetic samples until you select a title. Your selection and Share names
choice stay in memory until reload or chart removal. Remove chart terminates
the worker. A running plugin could remember values already shared across views.

Live `titles` contains copies for the selected titles in display order. Each
has a `title` alias (Title 1, Title 2, etc.) unless Share names is enabled.
Only the active metric's fields are included in each update.

- `metric === 'ratings'` includes scores (story, art, world, characters) and average.
- `metric === 'rank'` includes rank, elo and rankedCount.
- `metric === 'reading'` includes status, read, total and latest.

Custom charts that assume every field is present should branch on metric.
Editor samples have no metric. The updated Score prism starter compares
ratings on a shared radar and reading or rank with horizontal bars.
Missing numbers are null. A null rankedCount means rankings
are locked. Clash ranks use the active tracker's fully rated titles, Elo
and alphabetical tiebreak. Rank is one-based. Latest is used for progress
only if total is unavailable. No journal, review text or artwork is sent
to the chart. The separate Tracker Insights embed retains its existing
snapshot contract.

Select Apply to library on a saved Layout to add a rail above the existing
grid or list. The tracker keeps control of title links and paging. Layouts
should arrange one to four titles left to right in equal columns as in
Cover rail. The approved worker receives title, read and optional cover
(200 × 300 ImageBitmap) for this group. Cover pixels arrive asynchronously.
It receives no reviews, notes, original cover files or internal indices.
The rail follows current filters and sorting, hides during bulk selection
and when empty, and has its own Restore layout button. The selection lives
in `ct.lab.library`. Older saves retain their original drawing code. Save
the updated Cover rail starter to use thumbnail rendering.

The host creates a sandboxed opaque-origin frame without same-origin privileges.
Its static bootstrap runs draft code in a dedicated drawing worker with an
OffscreenCanvas and network restrictions. The editor and gallery previews receive synthetic
data only. The worker receives no registry services, browser storage handles or
tracker messages. A three-second draw timeout handles stalled frames. Use
trusted code only. This guard cannot enforce a hard memory limit or protect
against every hostile script. Test with `python tests/plugin_lab.py`.
