# Intelligent UI 0.1.0 | Benchmark replay

## Latest default prompt run

[264 fresh GPT-6 Luna answers](benchmarks/v1/default.md) cover 46 screen tasks and 20 everyday tasks, four attempts each. After installing dependencies and Chromium as shown below, run `npm run benchmark:default` to reproduce the grades and screenshots without a key. Open `output/replay-v1/2026-12-21T08-35-19-356Z/rendered/index.html`. The [archive](benchmarks/archive/display-default.json.gz) includes prompts, replies, timing, token usage and review decisions.

## mdocUI 0.13.0 replay

After the setup below, run `npm run benchmark:mdocui` to render the same 264 mdocUI replies with 0.9.2, 0.13.0 alone and 0.13.0 with `voidTags`. The [results and review](benchmarks/v1/mdocui.md) include the report path. This command makes no model requests and leaves the frozen replay intact.

## Benchmark v1.0

Run from the root with Node 24. The release candidate is the default dataset. The default path does not call the model. Both tracks share the same frozen inputs as the live run. Use the [full method and review procedure](benchmarks/v1/README.md) for prompt sources, dependencies and a new paid experiment.

```sh
npm ci
npx playwright-core install chromium
npm run benchmark
npm run benchmark:preview
```

Open [the v1.0 explorer](http://127.0.0.1:4174/v1/). It includes raw English tasks, exact system messages, generated replies, both views and individual grades. The [archive](benchmarks/archive/v1-release.json.gz) contains 1,320 responses. Running `npm run benchmark:ui` verifies the 920 screen responses only. Running `npm run benchmark:everyday` verifies the 400 everyday responses only. The replay reruns browser checks, reuses recorded task decisions and compares six CSVs byte for byte. API usage and timings come from the original requests. Open `output/replay-v1/2026-12-21T02-15-25-658Z/rendered/index.html` for the release candidate. The [original v1.0 run](http://127.0.0.1:4174/v1/original/) remains available separately.

| Command | Inputs | Purpose |
| --- | --- | --- |
| `npm run benchmark:check` | No model calls | Validate the two tracks and 720 rendering fixtures |
| `npm run benchmark:replay` | 1,320 fresh release-candidate answers | Verify the current renderer and CSVs |
| `npm run benchmark:v1:original` | 1,320 earlier answers | Reproduce the first run with the initial renderer |
| `npm run benchmark:v1:fixed` | Same earlier answers | Check the renderer fixes on known examples |
| `npm run benchmark:build` | All three v1 datasets | Build the explorer with available local screenshots |


**Billing** Only the separate `npm run benchmark:live` command starts a fresh v1.0 collection of up to 1,320 API requests. Keep the server key out of frontend code and archives.

Run the published model outputs through up to five React renderers on your own machine. Check the visible UI, compare the scores and inspect the failures. No model credentials are needed. The included outputs are synthetic examples.

## Compare the SDK type descriptions

Run `npm run benchmark:series` for the current [renderer replay](benchmarks/v1/prompt-types.md#renderer-replay) on both sets of 264 responses. This uses no API key. It applies the recorded review changes only after both viewport checks pass and rejects unexpected changes in browser eligibility.

Run `npm run benchmark:types` to render 264 archived Intelligent UI responses from each batch without an API key. The [study](benchmarks/v1/prompt-types.md) lists the run ID, report path and limitations. `npm run benchmark:types:check` validates the plan offline. `npm run benchmark:types:live` starts a new billable batch of up to 264 calls using the opt-in typed preset.

## Compare the updated renderer

Run `npm run benchmark:v1:fixed` to render the first run’s inputs with the new SDK. It verifies both widths and checks all previously cramped headers and poll actions at four viewport sizes. After `npm run benchmark:build` and `npm run benchmark:preview`, open [the comparison](http://127.0.0.1:4174/v1/renderer/). The [review and remaining limitations](benchmarks/v1/README.md#renderer-replay) are separate from the frozen v1.0 results.

## Historical replays

Extract the v0.1.0 source ZIP or use a clean checkout. From the extracted `intelligent-ui-0.1.0` folder, with Node 24 and npm, run

```sh
npm ci
npx playwright-core install chromium
node replay.mjs
```

Dependency and browser installation may use the network. The replay uses a local server and never submits a generation or judging request. It overwrites derived files inside the extracted copy. Chromium 148.0.7778.96 was used for the reference results. Fonts, platform and browser versions may affect layout. A mismatch stops the check and prints the files to compare.

The historical runner replays 4,246 records (3,694 distinct generations) at 1100 and 390 pixels and compares all result rows, difficulty bands and summaries with the reference CSVs embedded in [the archives](benchmarks/archive). Open `output/replay/<run>/rendered/index.html` after the run. For each answer, inspect its prompt, raw text, screenshots and available repairs. For a faster local check of the seven repaired examples and counterexamples, run `npm run test:normalizer`. Use `npm run verify` for the project test suite.

For the separate [everyday display study](benchmarks/everyday/README.md), run `npm run benchmark:legacy:everyday`. It replays 160 answers on 20 new questions, outside the nine-archive suite.

Run `node replay.mjs mixed` for [the default prompt and original A](benchmarks/MIXED.md) or `node replay.mjs daily` for chat format selection. Use `node replay.mjs daily --fixed` to verify the updated renderer with the same 60 questions and responses. The mixed study reuses A’s 184 answers. The daily study checks browser behavior directly and has no blind review keys.

Use `npm run benchmark:abc` to [compare three SDK Minimal prompts](benchmarks/ABC.md) on the same renderer. A and B reuse 368 records from the two prior SDK batches. Use `node replay.mjs sdk-v2` for the [live shorthand results](benchmarks/SDK-SHORTHAND.md). Use `node replay.mjs sdk` for the [368-response SDK comparison](benchmarks/SDK.md). Use `node replay.mjs prompts`, `node replay.mjs 920`, `node replay.mjs 138` or `node replay.mjs 552` for one batch. The archives contain the exact questions and system instructions, raw model outputs, API usage, timing, blind keys and saved decisions. The extraction target is isolated from live data under `output/openui/`.

Run `npm run benchmark:legacy:everyday` and `npm run benchmark:mixed` to verify the Display syntax repairs on the two affected datasets. The original archives retain the model text, timing, usage and initial grades. The runner applies [the reviewed changes](benchmarks/archive/syntax-review.json), repeats browser checks and compares each CSV with [the replay references](benchmarks/archive/syntax-replay.json.gz). The explorer includes the original and replay result CSVs for comparison.

The original replays pin the matching Display rules, label rendering and header behavior in isolated browser pages. Run `npm run benchmark:sdk:fixed` for the [current SDK on 368 archived responses](benchmarks/SDK.md#replay-after-renderer-fixes). For the [renderer fixes](benchmarks/PROMPTS.md#renderer-update-on-the-same-answers), use `npm run benchmark:prompts:fixed`. Its output is under `output/replay-fixed/`. It keeps all original prompts, strict scores, responses, usage and timings and verifies the revised result, band and summary CSV digests.

Run `npm run benchmark:shorthand` for the independent [paired syntax benchmark](benchmarks/SHORTHAND.md). The local report `output/shorthand/report.json` contains both serializations, token counts, sample identifiers and exclusions.

## Historical five-framework results

See the separate [five-prompt study](benchmarks/PROMPTS.md) for the English Display-only comparison and its results.

The five-framework run `2026-12-20T13-54-45-001Z` generated 920 fresh answers. For the independent explorer, run `npm run benchmark:build` and `npm run benchmark:preview` and visit [port 4174](http://127.0.0.1:4174/). See the [full procedure and prompt sources](benchmarks/README.md).

| Framework | Strict | Browser | Task pass | All 4 | System / call | Avg input | Avg output | Avg total | Mean time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Intelligent UI** | 161/184 | 183/184 | 177/184 (96.2%) | 41/46 | 2,605 | 2,710 | 1,060 | 3,770 | 6.96 s |
| OpenUI Lang | 161/184 | 184/184 | 174/184 (94.6%) | 38/46 | 3,380 | 3,485 | 886 | 4,371 | 6.45 s |
| json-render | 113/184 | 173/184 | 152/184 (82.6%) | 21/46 | 8,212 | 8,360 | 2,791 | 11,151 | 15.64 s |
| mdocui | 117/184 | 123/184 | 114/184 (62.0%) | 14/46 | 4,374 | 4,479 | 1,056 | 5,535 | 7.58 s |
| A2UI | 117/184 | 121/184 | 109/184 (59.2%) | 9/46 | 3,179 | 3,284 | 1,183 | 4,467 | 7.41 s |

System tokens are o200k_base counts for one system message body. API input includes this text, the user request, framing and cached tokens. Output comes from usage. We divide aggregate costs in tokens by 184, rounding the columns independently. No billing information is inferred.

Browser checks admitted 784 responses for assisted task review. 58 of those failed task requirements. The A2UI prompt omitted ID character restrictions. Of 51 affected responses, 50 more passed both browser checks when we changed only invalid IDs and references. This diagnostic raises browser passes from 121 to 171 with no new calls. No additional task passes were awarded. The archive contains the separate transitions. To inspect Intelligent UI failures, look at rows 84, 271, 417, 509, 609, 621 and 709 (zero-based indices).

## Earlier three-framework baselines

The earlier four-trial run uses 46 public tasks and four generations per task per framework. All three share the same 70 component names and shadcn/ui views, with format-specific prompts, parsers, rendering adapters and recovery behavior. The results describe these configurations. This is an independent project evaluation.

| Configuration | Strict structure | Browser checks | Task pass | All four passed | System / call | API tokens | Mean generation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Intelligent UI Display | 155/184 | 184/184 | 181/184 | 44/46 | 2,605 | 695,944 | 7.27 s |
| json-render | 116/184 | 171/184 | 144/184 | 25/46 | 8,212 | 2,045,253 | 16.34 s |
| mdocui | 118/184 | 121/184 | 118/184 | 15/46 | 4,374 | 1,015,911 | 7.54 s |

- Four trials per task, run `2026-12-20T09-18-16-103Z`. Inspect Display failures 241, 313 and 504. A visible scheduling form did not provide the requested global filter. Submitting a proposal for approval also failed the requirement to approve it.
- One additional trial per task, run `2026-12-20T11-20-37-567Z`. Display passed 39/46 strict checks and 46/46 final checks. Read the seven repairs in the report. This run reuses the same tasks and cannot establish repeat stability.
- Cached input is included in the API token counts. Generation timing and usage are archived. Replaying cannot independently verify the provider billing or reproduce live latency.

## Limits and independent review

The project used earlier failures to improve the Display adapter. The framework prompts differ in length. The json-render harness uses its stream compiler and React renderer without a separate `autoFixSpec` pass. The task decisions are saved judgments from the assistant involved in developing the project. Replaying recalculates the deterministic checks and applies these judgments. Independent semantic review requires new reviewers. Samples of buttons were checked for local response. Backend actions and all possible interactions were outside the test.

The separate [100-task card study](docs/reliability.md) includes less favorable results. Under the earlier native compact prompt, Display originally passed 39/100. Task mix, examples and prompt budget matter.

See [the rendering methodology](docs/rendered.md), [the harness](benchmarks/openui/browser.tsx), [normalization rules](docs/normalizer.md) and [notices](NOTICE.md). These tasks and the reference catalog are adapted from [Generative UI Bench](https://github.com/thesysdev/generative-ui-bench) by Thesys Inc. under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This distribution includes five protocol mappings, captured outputs, local evaluation and reports.
