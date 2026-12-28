# Clean_tracker
## Showcase colours

New images are analysed on device by [Focal](https://remiuko.github.io/Colour-extraction-test/). Existing images are analysed as you browse. Open the palette window to copy a colour, reanalyse the current image or **Reanalyse all** across trackers. Saved custom colours and region picks stay in place until you choose **Use automatic** and analysis succeeds.

**Open in Focal** sends a copy of the saved image to a new tab over a temporary same-origin BroadcastChannel. Focal weights and lessons in this browser affect automatic palettes. For a manual choice, use **Send to tracker**, then **Import a Focal palette** and confirm the preview on the selected image.

For local testing, serve this repo and Colour-extraction-test as sibling directories on the same origin. The tracker caches five roles per image and uses its built-in extractor if the Focal worker cannot load. Run `python tests/focal.py` with Playwright and Chromium installed to check the integration.

## Atmosphere

Turn on **Atmosphere** in the Showcase palette window to automatically choose an effect, motion speed, intensity and backdrop dimming. Turn it off to return to your manual effect and sliders. The switch is saved in this browser. Animation settings still apply.

The Focal worker measures brightness, contrast, colour temperature, vivid coverage and local detail in the trimmed image, then combines them with Focal's glow, band and accent signals. These are visual heuristics. The result is cached with each image and applied when the carousel settles. A custom palette keeps its colours even when Atmosphere chooses the effect.
