# Benchmark v1.0 · Release candidate

[Screen results](http://127.0.0.1:4174/v1/#ui) · [Everyday results](http://127.0.0.1:4174/v1/#everyday) · [Frozen policy](policy.md) · [Archive](../archive/v1-release.json.gz) · [English task summaries](../../README.md#benchmarks)

This independent project run compares five complete React integrations. Results describe these packages, prompts and adapters. They are not the upstream leaderboard. The screen tasks have informed earlier tuning. The 20 everyday tasks have also been used during development. The two tracks are kept separate.

The [latest default prompt run](default.md) tested Intelligent UI alone on 264 fresh responses. It passed 177/184 screen attempts and 80/80 everyday attempts. The [typed prompt experiment](prompt-types.md) and the five-framework release results below retain their original samples.

**[mdocUI 0.13.0 replay](mdocui.md)** · The same saved replies passed 184/184 screen browser checks. With `voidTags` and a targeted task review, 182/184 screens and 80/80 everyday answers passed. Run `npm run benchmark:mdocui` to compare all three configurations. The frozen tables below use 0.9.2.

## Frozen release run

Run `2026-12-21T02-15-25-658Z` contains **1,320 fresh English responses** from GPT-6 Luna. Every request completed with a stop finish reason, response timing and usage. The archive accounts for 5,464,156 input tokens (5,446,491 cached) and 1,310,306 output tokens. All requests were newly submitted. The system prompts, task text, parameters, dependency versions and request order exactly match the original run. Identical output text can recur across short tasks.

The manifest SHA-256 is `147553274fe843ed6c3dc4abaa188a55a6f339c676a391cdf9baa10de307918a`. We checked 140 input file digests before collecting answers and again when archiving. Only three files differ from the initial run. The shared CardHeader no longer uses inline-size containment. The Display parser and repair types handle a narrowly defined pipe-delimiter error. The prompt builder and all 70 component signatures are unchanged.

The [generator](generate.ts) sends one English system message and the original task text. It does not include rubric metadata, conversation history, or the format name in the user message. The [plan](plan.ts) interleaves formats across 66 questions, with four repeats per question per format. Settings are temperature 0.7, reasoning effort none, streaming, 16,384 completion tokens maximum, up to 16 requests in flight and 220 ms between scheduled starts. Calls are never resubmitted automatically.

### Screen tasks

The 46 [Generative UI Bench tasks](../../third_party/generative-ui-bench/briefs/briefs.ts) yield 920 attempts. [Summary CSV](http://127.0.0.1:4174/v1/ui-summary.csv) · [Per-response CSV](http://127.0.0.1:4174/v1/ui-results.csv)

| Framework          |        Task pass | All 4 | System | Input | Output |  Total | Tokens / pass |    Mean |     P95 |
| ------------------ | ---------------: | ----: | -----: | ----: | -----: | -----: | ------------: | ------: | ------: |
| **Intelligent UI** | 178/184 (96.74%) | 42/46 |  1,059 | 1,164 |    836 |  2,000 |         2,067 |  5.29 s | 11.86 s |
| OpenUI Lang        | 168/184 (91.30%) | 36/46 |  3,380 | 3,485 |    922 |  4,407 |         4,827 |  6.36 s | 14.27 s |
| A2UI               | 160/184 (86.96%) | 32/46 |  3,228 | 3,333 |  1,124 |  4,457 |         5,125 |  7.68 s | 17.15 s |
| json-render        | 158/184 (85.87%) | 26/46 |  8,212 | 8,317 |  2,878 | 11,195 |        13,038 | 15.12 s | 33.05 s |
| mdocui             | 112/184 (60.87%) | 17/46 |  4,390 | 4,495 |  1,037 |  5,532 |         9,088 |  6.92 s | 15.31 s |

### Everyday tasks

The 20 [everyday tasks](../everyday/questions.ts) yield 400 attempts. The first 15 cover short text, lists and tables. The other five require controls or charts. [Summary CSV](http://127.0.0.1:4174/v1/everyday-summary.csv) · [Per-response CSV](http://127.0.0.1:4174/v1/everyday-results.csv)

| Framework          |       Task pass | All 4 | System | Input | Output | Total | Tokens / pass |   Mean |    P95 |
| ------------------ | --------------: | ----: | -----: | ----: | -----: | ----: | ------------: | -----: | -----: |
| **Intelligent UI** |  77/80 (96.25%) | 18/20 |  1,059 | 1,100 |     53 | 1,153 |         1,198 | 1.11 s | 1.48 s |
| OpenUI Lang        | 80/80 (100.00%) | 20/20 |  3,380 | 3,421 |    106 | 3,527 |         3,527 | 1.46 s | 1.97 s |
| A2UI               | 80/80 (100.00%) | 20/20 |  3,228 | 3,269 |    209 | 3,478 |         3,478 | 2.01 s | 2.81 s |
| json-render        |  79/80 (98.75%) | 19/20 |  8,212 | 8,253 |    316 | 8,569 |         8,677 | 2.42 s | 3.59 s |
| mdocui             | 80/80 (100.00%) | 20/20 |  4,390 | 4,431 |     64 | 4,495 |         4,495 | 1.16 s | 1.45 s |

Intelligent UI, OpenUI Lang, A2UI and mdocui each passed 60/60 static attempts. json-render passed 59/60. On the widget subset, Intelligent UI passed 17/20 and the other four passed 20/20. For Intelligent UI the 15 static tasks used 46.75 output tokens per attempt.

## Integration audit

[Preflight](check.ts) rendered two shared worked examples and 70 catalog examples in five formats at 390 and 1100 pixels. All 720 checks passed, including normalized visible text equality, dashboard charts and table, form submission and radio and checkbox presence. We corrected reference-slot order for forms and waited for local images to decode before collection. The five adapters use the same project shadcn/ui views. No renderer was given the original question. This disables the optional request-aware recovery in Intelligent UI.

| Format and installed version        | System | Prompt and execution                                                                                                                                                                                                                                            |
| ----------------------------------- | -----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Intelligent UI 0.1.0                |  1,059 | Unmodified [release SDK prompt](../everyday/first.txt), standard allowlist, strict-first local normalization and React Display.                                                                                                                                 |
| OpenUI Lang 1.3.1                   |  3,380 | `createLibrary().prompt()` with static reference guidance and the two shared examples. Native permissive parser and React Renderer.                                                                                                                             |
| A2UI React 0.17.1 / web_core 0.18.0 |  3,228 | Project-built static version 1.0 catalog with createSurface and updateComponents, both examples and explicit UAX #31 ID rules. MessageProcessor and A2uiSurface. No live answer needed the adapter's unique-ID remapping.                                       |
| json-render 0.24.0                  |  8,212 | Upstream benchmark `catalog.prompt()` rules and examples. Omitted the extra user-side reminder to keep identical user messages. Guarded JSONL patch compiler, reference slot mapping, default `autoFixSpec`, provider and React renderer.                       |
| mdocui 0.9.2                        |  4,390 | `generatePrompt` and React Renderer with normal fallback and shared prose renderer. The stock composition example uses unrelated lowercase components. We replaced that section with the 70-tag catalog's nesting rules and examples, keeping Markdown support. |

See [prompt construction](plan.ts), [the catalog](../openui/catalog.ts), [native implementations](../openui/native.tsx) and [browser integration](../openui/browser.tsx). The experiment compares intended integrations, not equal-length prompts. Protocol-specific constraints and example counts differ. In particular, the Display SDK uses its own short example.

## How the results were scored

The two tables count attempts except for All 4, which counts tasks. Times measure generation only.

### Screens · 184 attempts and 46 tasks per integration

| Framework      | Raw protocol | Both widths | Final | All 4 | Reported repairs | Pass with repair | Mean first text |     P50 |     P95 |
| -------------- | -----------: | ----------: | ----: | ----: | ---------------: | ---------------: | --------------: | ------: | ------: |
| Intelligent UI |          178 |         180 |   178 |    42 |                4 |                4 |          0.81 s |  3.96 s | 11.86 s |
| OpenUI Lang    |          157 |         183 |   168 |    36 |                0 |                0 |          0.81 s |  4.65 s | 14.27 s |
| A2UI           |          163 |         172 |   160 |    32 |                0 |                0 |          0.87 s |  6.37 s | 17.15 s |
| json-render    |          134 |         176 |   158 |    26 |               28 |               15 |          0.82 s | 11.43 s | 33.05 s |
| mdocui         |          105 |         118 |   112 |    17 |                0 |                0 |          0.84 s |  5.50 s | 15.31 s |

### Everyday · 80 attempts and 20 tasks per integration

| Framework      | Raw protocol | Both widths | Final | All 4 | Reported repairs | Pass with repair | Mean first text |    P50 |    P95 |
| -------------- | -----------: | ----------: | ----: | ----: | ---------------: | ---------------: | --------------: | -----: | -----: |
| Intelligent UI |           77 |          77 |    77 |    18 |                1 |                1 |          0.83 s | 1.00 s | 1.48 s |
| OpenUI Lang    |           79 |          80 |    80 |    20 |                0 |                0 |          0.81 s | 1.39 s | 1.97 s |
| A2UI           |           80 |          80 |    80 |    20 |                0 |                0 |          0.83 s | 1.86 s | 2.81 s |
| json-render    |           78 |          80 |    79 |    19 |                1 |                0 |          0.87 s | 2.26 s | 3.59 s |
| mdocui         |           80 |          80 |    80 |    20 |                0 |                0 |          0.81 s | 1.13 s | 1.45 s |

1. [Raw protocol diagnostics](protocol.ts) run before recovery. Validators differ by format. This column does not gate the final grade.
2. [Browser checks](../openui/visual.ts) rendered both widths in local Chromium, isolated from external requests. Checks include visible errors and markup, layout overflow, tables, charts, opened panels and eligible button actions. The [everyday probes](../everyday/probes.ts) also verify rendered values and local selection, toggling and progress behavior. Of 1,320 answers, 94 failed at this stage.
3. The project assistant assessed the other 1,226 responses using the [blind evidence queue](evidence.ts). Rubric review used the visible text, controls, table and chart evidence, action and panel results, grouped comparisons, targeted checks for missing content and sampled screenshots. Names of frameworks, token counts, timing and ordering were withheld from this review queue. 54 additional attempts failed task review. All 2,452 surviving viewport renderings passed the [narrow text scan](readability.ts). No independent human panel, pixel-by-pixel inspection or backend testing was performed.

Reported fixes include five Display recoveries and 29 json-render repairs involving dangling references. Native fallback without an explicit repair event is excluded. No A2UI ID remapping was needed. In mdocui, 65 of the 66 screen attempts failing browser checks had malformed-tag diagnostics. The remaining attempt (#227) had an unclosed tag and visible markup. These measurements reflect the specific integrations and are sensitive to prompt guidance and schema choices. The same tasks previously informed development, so the figures do not measure performance on unseen questions.

### Failure audit for Intelligent UI

The explorer uses zero-based indices. None of these answers was regenerated or repaired after the freeze.

- Screen #8 leaked malformed inventory markup. #11 and #395 had empty account selectors. #167 omitted chart data. #477 compared the same term a year earlier instead of the preceding term. #1245 placed application and waitlist data outside their chart.
- Everyday #311 and #754 emitted a comma-separated value expression without the required array brackets. #731 produced read-only Markdown checkboxes. Prompt-based recovery from the original question was disabled for all five integrations. All three failures are included.

## Token and latency accounting

Input and output are provider usage, including failed attempts. Cached tokens are a subset of input. System counts use `o200k_base` on the system body and are already included in API input. Mean total uses unrounded input plus output. Tokens per success equal all tokens for a format and track divided by final passes. These are token counts, not invoices. The [scorer](results.ts) reports usage coverage and withholds the per-pass number when usage is incomplete.

Latency is request start to end of stream, excluding queue time, browser rendering and review. First text uses the first nonempty delta. P50 and P95 use nearest rank. Cache reuse, network, provider traffic and output lengths matter. Replays reuse original timings and decisions. There are 46 or 20 distinct questions, with repeated samples. A one-answer lead does not establish superiority.

## Renderer replay

There are three distinct columns in the explorer. The [initial run](ORIGINAL.md) used the previous renderer. The [renderer replay](ORIGINAL.md#renderer-replay) uses those original outputs under the corrected renderer. The release candidate results use fresh API calls. The latter two use the same renderer. Changes between them can be due to model sampling and service conditions. Cross-run timing is descriptive.

Each cell shows passes per attempt and then the number of questions passing all four times.

| Track    | Integration    | First generation | First answers replayed | Fresh generation |
| -------- | -------------- | ---------------: | ---------------------: | ---------------: |
| ui       | Intelligent UI |  174/184 · 36/46 |        181/184 · 43/46 |  178/184 · 42/46 |
| ui       | OpenUI Lang    |  173/184 · 38/46 |        174/184 · 38/46 |  168/184 · 36/46 |
| ui       | A2UI           |  166/184 · 32/46 |        167/184 · 32/46 |  160/184 · 32/46 |
| ui       | json-render    |  134/184 · 17/46 |        153/184 · 26/46 |  158/184 · 26/46 |
| ui       | mdocui         |  111/184 · 15/46 |        112/184 · 16/46 |  112/184 · 17/46 |
| everyday | Intelligent UI |    79/80 · 19/20 |          80/80 · 20/20 |    77/80 · 18/20 |
| everyday | OpenUI Lang    |    77/80 · 17/20 |          77/80 · 17/20 |    80/80 · 20/20 |
| everyday | A2UI           |    80/80 · 20/20 |          80/80 · 20/20 |    80/80 · 20/20 |
| everyday | json-render    |    75/80 · 17/20 |          75/80 · 17/20 |    79/80 · 19/20 |
| everyday | mdocui         |    79/80 · 19/20 |          79/80 · 19/20 |    80/80 · 20/20 |

Use `npm run benchmark:v1:original` for the frozen initial renderer and `npm run benchmark:v1:fixed` for the same outputs under the corrected renderer. Run `npm run benchmark:build` afterward to include the original screenshots and [the comparison page](http://127.0.0.1:4174/v1/renderer/). The fresh archive is independent of both replays.

## Offline commands

After `npm ci` and `npx playwright-core install chromium`, run from the repository root.

```sh
npm run benchmark
npm run benchmark:preview
```

Open [the explorer](http://127.0.0.1:4174/v1/) or `output/replay-v1/2026-12-21T02-15-25-658Z/rendered/index.html`. Use `npm run benchmark:check` to check the prompts and fixtures, `npm run benchmark:replay` to replay without building the dashboard, or `npm run benchmark:ui` and `npm run benchmark:everyday` to replay a single track. The single-track reports go to `output/replay-v1-ui` and `output/replay-v1-everyday`. The dashboard build alone works without screenshots. Build after full replay to include the images.

The run checks the result, group and summary CSV for each track byte for byte. The [compressed reference](../archive/v1-release.json.gz) SHA-256 is `f3208172e794e5d6b2aecbc75597d15656211bccb87aa7589812388684d16996`. It contains manifest, starts, raw replies, individual decisions and result references. Browser and font differences can change results. Use the archived package lock and Chromium 148.0.7778.96.

## New generation and review

**Paid operation.** Set the server's environment variables as documented in [the example](../../.env.example), select `gpt-6-luna` and run `npm run benchmark:live` only for a new batch of 1,320 requests. The output is under `output/bench-v1/<id>`. After interruption use `npm run benchmark:live -- --resume=<id>` only once the original process has stopped. Started indices are never automatically resubmitted. An unresolved start requires investigation and prevents publishing complete totals.

Replace RUN_ID below with the printed ID. Generation and review are separate.

```sh
IUI_REPLAY_ROOT=output/bench-v1 npx tsx benchmarks/openui/visual.ts RUN_ID --v1
npx tsx benchmarks/v1/review.ts RUN_ID
npx tsx benchmarks/v1/readability.ts RUN_ID
```

Give reviewers `review/blind.json` and `review/narrow.json` without model, format, timing or usage. Compare against all requirements. Save `reviews.json` at the run root as an object keyed by the complete anonymous keys, each value containing `pass` (boolean) and `note` (nonempty explanation). Then run `npx tsx benchmarks/v1/cli.ts report RUN_ID` to write a separate report. This preserves the reference dataset.
