# Generative UI Benchmark

## Latest default prompt run

[264 fresh GPT-6 Luna answers](v1/default.md) cover 46 screen tasks and 20 everyday tasks, four attempts each. After installing dependencies and Chromium as shown below, run `npm run benchmark:default` to reproduce the grades and screenshots without a key. Open `output/replay-v1/2026-12-21T08-35-19-356Z/rendered/index.html`. The [archive](archive/display-default.json.gz) includes prompts, replies, timing, token usage and review decisions.

## Benchmark v1.0

Run from the root with Node 24. The release candidate is the default dataset. The default path does not call the model. Both tracks share the same frozen inputs as the live run. Use the [full method and review procedure](v1/README.md) for prompt sources, dependencies and a new paid experiment.

```sh
npm ci
npx playwright-core install chromium
npm run benchmark
npm run benchmark:preview
```

Open [the v1.0 explorer](http://127.0.0.1:4174/v1/). It includes raw English tasks, exact system messages, generated replies, both views and individual grades. The [archive](archive/v1-release.json.gz) contains 1,320 responses. Running `npm run benchmark:ui` verifies the 920 screen responses only. Running `npm run benchmark:everyday` verifies the 400 everyday responses only. The replay reruns browser checks, reuses recorded task decisions and compares six CSVs byte for byte. API usage and timings come from the original requests. Open `output/replay-v1/2026-12-21T02-15-25-658Z/rendered/index.html` for the release candidate. The [original v1.0 run](http://127.0.0.1:4174/v1/original/) remains available separately.

| Command                         | Inputs                                | Purpose                                             |
| ------------------------------- | ------------------------------------- | --------------------------------------------------- |
| `npm run benchmark:check`       | No model calls                        | Validate the two tracks and 720 rendering fixtures  |
| `npm run benchmark:replay`      | 1,320 fresh release-candidate answers | Verify the current renderer and CSVs                |
| `npm run benchmark:v1:original` | 1,320 earlier answers                 | Reproduce the first run with the initial renderer   |
| `npm run benchmark:v1:fixed`    | Same earlier answers                  | Check the renderer fixes on known examples          |
| `npm run benchmark:build`       | All three v1 datasets                 | Build the explorer with available local screenshots |

**Billing** Only the separate `npm run benchmark:live` command starts a fresh v1.0 collection of up to 1,320 API requests. Keep the server key out of frontend code and archives.

## Historical suite

Run from the repository root with Node 24. The Playground, Chat demo and SDK checks run independently of this suite. The manual Benchmark replay workflow also runs without a model key.

```sh
npm ci
npx playwright-core install chromium
npm run benchmark:legacy
npm run benchmark:preview
```

Open the [local comparison](http://127.0.0.1:4174/). Each response links to a local preview, model output, task and actual system message. For a quick look, `npm run benchmark:build` builds the dashboard from saved data without replay. The full command verifies the examples and plan, replays all nine archives, compares the CSVs and browser-tests the dashboard. `node replay.mjs 920` replays only the five-framework run. Inspect both original viewport sizes in `output/replay/<id>/rendered/index.html`.

## Everyday display

Run `npm run benchmark:legacy:everyday` independently to [compare Markdown First with the prior mixed default](everyday/README.md). This set contains 160 responses and 320 screenshots across 20 new questions. To see the [local report](http://127.0.0.1:4174/everyday.html) with screenshots, run its replay before building the explorer.

The everyday and mixed replays use [reviewed syntax fixes](archive/syntax-review.json) and [updated CSV references](archive/syntax-replay.json.gz). Their original compressed archives are unchanged.

## Markdown and UI

Run `npm run benchmark:mixed` for the [default versus A](MIXED.md) and `npm run benchmark:daily` for the 60 chat responses. Use `npm run benchmark:daily:fixed` for the same chat replies with request recovery and math rendering. All three replays run offline. The screen comparison repeats the 184 A responses from the SDK study. Run the daily replay before building the explorer to embed screenshots in the [chat report](http://127.0.0.1:4174/daily.html).

## Frozen renderer, three prompts

Run `npm run benchmark:abc` for the [A/B/C study](ABC.md). The [local explorer](http://127.0.0.1:4174/?study=abc) includes the actual prompts and a CSV of shorthand locations. The combined archive contains 368 previous SDK Minimal answers and 184 new answers. The original billing and generation times are retained. Do not count the two control groups twice when totaling usage across archives.

## Live shorthand comparison

See the [English study](SDK-SHORTHAND.md) and [paired results](http://127.0.0.1:4174/?study=sdk-v2). Run `npm run benchmark:sdk:shorthand` for a keyless replay of the 368 new answers. The comparison CSV includes both generations, the earlier renderer replay, and line-level shorthand locations. This study is separate from the offline serialization comparison below.

## Comparing output syntax

Run `npm run benchmark:shorthand` to compare composition and shorthand on the same 368 archived SDK responses. The [method and results](SHORTHAND.md) explain eligibility, round-trip checks and the distinction from a live generation study. This is included in `npm run benchmark:all`.

## Revised SDK prompts

The [SDK comparison](SDK.md) and [SDK prompts tab](http://127.0.0.1:4174/?study=sdk) cover 368 new English requests. Run `npm run benchmark:sdk` to inspect the plan and `npm run benchmark:sdk:replay` to verify this archive. Use `npm run benchmark:sdk:fixed` to compare the updated renderer with the same inputs and the [revised review notes](archive/sdk-review.json). Only `npm run benchmark:sdk:live` submits the two-prompt plan for up to 368 billable generations.

## Five English prompts

The [Display-only experiment](PROMPTS.md) holds the renderer fixed and tests five English system prompts. The [5 prompts tab](http://127.0.0.1:4174/?study=prompts) uses a new set of 920 answers. Run `npm run benchmark:prompts:replay` to verify just this archive. Use `npm run benchmark:prompts:fixed` to replay the revised renderer against those same 920 answers. New plans use the current SDK Minimal and SDK Compact instructions. The original five-framework run below is a separate experiment.

## Prompt provenance

We reused 46 [Generative UI Bench](https://github.com/thesysdev/generative-ui-bench) tasks, the same 70 component names and views, and the same two worked examples translated into each format. The [catalog](openui/catalog.ts) and [additional mappings](openui/extended.ts) contain the exact builders. None of the prompts is claimed to be ChatGPT's private system message.

| Configuration          | System tokens per request | Source                                                                                                                                                        |
| ---------------------- | ------------------------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Intelligent UI Display |                     2,605 | Project static tag grammar and shared signatures                                                                                                              |
| json-render            |                     8,212 | Upstream benchmark systemPrompt() and its extra user-message formatting reminder                                                                              |
| mdocui                 |                     4,374 | mdocui generatePrompt() with our catalog, shortened before COMPOSITION and adapted to require Markdoc tags                                                    |
| OpenUI Lang            |                     3,380 | [SDK library](https://www.openui.com/docs/openui-lang/defining-components) prompt generator with our static rules and examples                                |
| A2UI                   |                     3,179 | Project static v1.0 JSONL instructions for createSurface and updateComponents with our catalog and the [A2UI renderer](https://a2ui.org/reference/renderers/) |

`systemTokens` counts the archived system text locally with o200k_base. It excludes message framing. Input and output come from API usage, including cached input once. System is part of input. Total is input plus output. Averages divide by the configuration's response count. The dashboard shows mean generation time, time to first text and p95 duration. These do not include rendering. Caching, interleaved concurrency and response length affect the timings.

## Scoring

Each framework parses and renders its own answer with shared shadcn/ui views. Strict scores check structure and assertions. Browser scores check both 1100 and 390 px, including selected button responses. A browser pass still requires a review of the visible task requirements. For the five-framework run the development assistant used automated checks over extracted text, controls, chart and table summaries, opened panels and closer review of flagged cases. This was assisted review, not independent human annotation or a pixel-by-pixel audit. Replaying reuses those judgments. The original 552 run applied a different review queue. Compare frameworks within a run. See [limits and reproduction](../REPRODUCE.md).

## Collecting new responses

`npm run benchmark:legacy:check` verifies the prompts and prepares the 920-call plan without sending it. **Only run `npm run benchmark:legacy:live` when you intend to incur up to 920 API calls** with a configured key and model access. GPT-6 Luna uses temperature 0.7, reasoning effort none and a 16,384 completion token limit. An interrupted run can be resumed with `npm run benchmark:legacy:live -- --resume=<id>`. Started requests are never silently retried. Keep a single writer per run.

```sh
npm run bench:openui:review -- <id>
npm run bench:openui:visual -- <id>
npm run bench:openui:visual-report -- <id> --prepare
```

Review the entries in `output/openui/<id>/rendered/pending.json`. For each, write one JSON object per line to `rendered/decisions.jsonl` with the same `key`, `brief`, boolean `pass` and a specific `note`. Run `npm run bench:openui:visual-report -- <id>` to generate the scored report. The older `bench:openui:report` command covers only the original three-format structural study. The checked-in dashboard is built from frozen archives.

For an offline A2UI sensitivity check after replay, run `IUI_REPLAY_ROOT=output/replay npx tsx benchmarks/openui/id-replay.ts 2026-12-20T13-54-45-001Z`. This changes invalid component IDs and their references in a separate copy, then checks both widths. See `output/a2ui-id-only/<id>/sensitivity.json`. The primary grades remain unchanged.
