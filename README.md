# Clean_tracker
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

## Taste Genome

Open **Insights → Taste Genome** to explore the selected shelf. Expand a genre or review tag to see its titles. All calculations run on your device and leave ratings and rankings unchanged.

A genre needs two rated titles. Each title contributes its current rating or, if unrated, its average scored review. Three extra votes at the shelf average soften small samples. Clash results can shift the difference by up to half a point. Only decisive matches between titles on this shelf with the genre on one side count towards that adjustment.

Repeated praise and criticism use review tags, counted once per title. The shortlist shows up to three unrated backlog titles whose known genres average more than 0.05 points above baseline after adjustment.

Run `node tests/taste.mjs` and `python tests/taste.py` to check scoring and navigation.

## Library Constellation

In **Insights → Constellation**, choose a title from the selected shelf. Tap an outer cover or its number to centre it, or tap a title name to open its page. **Backlog** limits the surrounding titles to that status.

The six strongest matches run clockwise from the top. Connections require a shared genre or a matching review tag with the same sentiment. Matching praise or criticism weighs more than a genre, and close ratings can strengthen a connection. Repeated tags count once per title. Calculations run locally when the map is opened or its selection changes.

Run `node tests/constellation.mjs` and `python tests/constellation.py` to check the matching and interface.
