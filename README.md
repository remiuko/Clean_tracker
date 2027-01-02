# Clean Tracker

An offline manhwa tracker: https://remiuko.github.io/Clean_tracker/. Plain HTML, CSS and JavaScript with no build step. Your library stays in your browser. Merging to `main` publishes the site.

## Change something

Each part is one folder. Ask any AI tool to read [AGENTS.md](AGENTS.md) first: it holds the rules, and [STRUCTURE.md](STRUCTURE.md) maps the files.

| To | Do this |
|---|---|
| Change a theme | Edit `js/themes/<name>/` |
| Change an effect or background | Edit `js/visuals/<name>/` |
| Change one screen | Edit `js/screens/<name>/` |
| Change shared buttons or dialogs | Edit `css/core/buttons.css` or `css/core/windows.css` |

### Add an effect

1. Run `node tools/new.mjs canvas "Name"` for lines and shapes, or `shader "Name"` for clouds, water and light. It makes a working folder in `js/visuals/` and adds it to the menu.
2. Edit `visual.js` in that folder. Sliders, pausing, frame rate and quality are handled for you.
3. Open **Plug-ins → Plugin Lab** in the tracker to see it and time it. Choose **Test all** to compare it with the others.

### Add a theme

1. Run `node tools/new.mjs theme "Name"`.
2. Set the colours in `theme.js`, and the look and button layout in `theme.css`.

### Remove either

Delete the folder and its line in `js/visuals/list.js` or `js/themes/list.js`. Anyone using it gets the first in the list.

### Without a command line

Copy a file from `tools/starters/` into a new folder, replace `NAME`, `KEY` and `ID` in it, and add the folder to `list.js`. When asked to change something, an AI tool can do all of this for you.

### Before it goes live

Run `node tools/bump.mjs` so browsers fetch the new files, and open a pull request. GitHub runs every test, and the site changes only after a merge to `main`.

## Plug-ins

Views opened from the Plug-ins page load only when opened, so they don't slow the tracker. Title Graph is the model for a separate one: its own repository and page, shown inside the tracker, with a copy of only the titles and scores it needs. `js/screens/plugins/plugins.js` lists them, and STRUCTURE.md describes what a view receives.

**Plugin Lab** previews and times the real effects and backgrounds, and lets you try your own drawing before it goes in the tracker.

## Showcase colours

New images are analysed on device by [Focal](https://remiuko.github.io/Colour-extraction-test/). Existing images are analysed as you browse. Open the palette window to copy a colour, reanalyse the current image or **Reanalyse all** across trackers. Saved custom colours and region picks stay in place until you choose **Use automatic** and analysis succeeds.

**Open in Focal** sends a copy of the saved image to a new tab over a temporary same-origin BroadcastChannel. Focal weights and lessons in this browser affect automatic palettes. For a manual choice, use **Send to tracker**, then **Import a Focal palette** and confirm the preview on the selected image.

For local testing, serve this repo and Colour-extraction-test as sibling directories on the same origin. The tracker caches five roles per image and uses its built-in extractor if the Focal worker cannot load. Run `python tests/focal.py` with Playwright and Chromium installed to check the integration.

## Atmosphere

Turn on **Atmosphere** in the Showcase palette window to automatically choose an effect, motion speed, intensity and backdrop dimming. Turn it off to return to your manual effect and sliders. The switch is saved in this browser. Animation settings still apply.

The Focal worker measures brightness, contrast, colour temperature, vivid coverage and local detail in the trimmed image, then combines them with Focal's glow, band and accent signals. These are visual heuristics. The result is cached with each image and applied when the carousel settles. A custom palette keeps its colours even when Atmosphere chooses the effect.

## Visual DNA

Open a library cover's three-dot menu and choose **Find similar covers**. The search compares the original artwork across the active shelf, regardless of pagination and filters. Choose **All** first to include every shelf. The window shows up to 12 other titles. Select a match to open its title page.

**Colour** compares hue and lightness distributions. **Composition** compares relative brightness and edge density in a 6 × 8 grid. **Overall** combines 55% colour with 45% composition. Percentages measure visual similarity under the selected mode. They do not predict ratings or identify subjects.

Analysis runs locally on demand, using a worker where supported. Fingerprints are reused for unchanged titles during this session. Run `python tests/visual.py` with Chromium and Playwright to exercise the search.

## Living panels

In the Showcase palette window, turn on **Living panels** independently of Atmosphere. The Focal worker checks for up to three bright regions with light falling off around them. Their sampled colours produce local glows and a soft reflection behind the centred card. The overlays follow the crop and disappear outside the visible Showcase or in Manage mode. Still mode and reduced motion keep the lighting static.

This is a contrast heuristic, so bright reflections may light up and small or hard-edged lights may be missed. Original image files are unchanged. Run `node tests/lights.mjs` for detector checks and `python tests/lights.py` for browser checks with the sibling Focal checkout.

## Release calendar

Open **Plug-ins → Calendar** to see which days new English chapters came out for the titles you’re reading. The sync button and **Check for chapters** fill it, going back up to four months. Coloured chapters are ones you haven’t read. Dates stay on your device and nothing is added to your titles.

## Activity

Open **Plug-ins → Activity** to see what you read, finished, added and reviewed each day, with a year of chapters at a glance. Entries start from when this was added. The newest 2,000 are kept, and sync shares them.

## Reading links

A title can have several reading links. Add them under **More reading links** in the title’s details, one per line. They all appear under **Read on**.

## Taste Genome

Open **Plug-ins → Taste Genome** to explore the selected shelf. Expand a genre or review tag to see its titles. All calculations run on your device and leave ratings and rankings unchanged.

A genre needs two rated titles. Each title contributes its current rating or, if unrated, its average scored review. Three extra votes at the shelf average soften small samples. Clash results can shift the difference by up to half a point. Only decisive matches between titles on this shelf with the genre on one side count towards that adjustment.

Repeated praise and criticism use review tags, counted once per title. The shortlist shows up to three unrated backlog titles whose known genres average more than 0.05 points above baseline after adjustment.

Run `node tests/taste.mjs` and `python tests/taste.py` to check scoring and navigation.

## Title Graph

Open **Plug-ins → Title Graph** to explore your shelves alongside catalogue matches. The route stays at `#data/constellation` for old links. The iframe loads the independent [Title Graph](https://remiuko.github.io/Title-graph-/) on demand. Personal + links, Personal titles and My backlog compare different sets. Use Open in Clean Tracker on a personal title to return to its title page.

The same-origin frame receives a temporary snapshot of titles, AniList IDs, formats, genres, backlog flags, scores and review tags. Leaving the view releases it. The full review text, covers and notes stay out of this snapshot. The separate-tab option uses a one-time BroadcastChannel.

Each title page also offers Related titles. The panel lazily loads assets/title-links.json, generated by the graph repository’s export-tracker.mjs. Catalogue updates require refreshing this index. Run `node tests/constellation.mjs` and `python tests/constellation.py` to check the bridge and interface.
