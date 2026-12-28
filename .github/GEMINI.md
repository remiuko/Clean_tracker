# Daily Gemini review

[Open the workflow](https://github.com/remiuko/Clean_tracker/actions/workflows/gemini.yml) and choose a successful run to read its Summary. GitHub schedules it for 08:37 UTC daily on main. Runs can be delayed or skipped. GitHub may disable scheduled workflows after 60 days without repository activity in a public repository. Re-enable it from Actions if necessary.

One generation per run, including manual dispatches. The job sends Google a rotating public title with up to six related titles and a public JavaScript excerpt of up to 6,000 characters. Reports are public suggestions. Never put private data in these inputs. The job has read-only repository access and cannot change the tracker. It has no connection to browser storage.

Set the Actions variable GEMINI_PAUSED to true to pause. The key belongs only in the Gemini_APIs Actions secret. The optional GEMINI_MODEL variable selects a model ID. Check Google AI Studio for model availability, pricing and quota before changing models. The workflow cannot enforce the provider's billing tier. Leave billing disabled for free-only use.

Failures including quota errors stop the run. No automatic retries or paid fallback. Check the failed step for status and the previous successful summary for the latest report. Run tests from the repository root with `python3 -B .github/test_gemini.py`.
