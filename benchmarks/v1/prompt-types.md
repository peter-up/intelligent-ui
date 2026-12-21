# Intelligent UI · Prompt type study

The typed prompt **lost eight screen passes** and tied the everyday result. Four bar charts worked, but three line charts still omitted array brackets. This run gives no evidence of a general reliability gain.

## Method

The [release baseline](../archive/v1-release.json.gz) contributes only its 264 Intelligent UI responses. The [new archive](../archive/display-types.json.gz) contains 264 fresh GPT-6 Luna responses. Every call completed with a stop reason, timing and usage. Both runs use all 70 components, the same 66 English questions in the same relative order and four attempts per question. Sampling used temperature 0.7, reasoning effort none and a 16,384 token completion limit. The release run interleaved five frameworks. This run sent only Intelligent UI requests. The two runs took place at different times. Timing, cache hits and output sampling may vary.

The [release system message](../everyday/first.txt) and [typed message](../../prompts/generated-display-typed.txt) differ only in the recommended types of 35 props across 25 tags. The audit covered 181 public props and 29 child slots. The 29 array props now describe their contents. Six other props specify dates, percentages or integer ranges. For example, `Series.values` recommends `number[]` and `ImageGallery.images` recommends `{src:string,alt:string}[]`. The [definitions](../../packages/react/src/protocol/catalog/presentation.ts) feed `defineComponent`. The [tests](../../tests/prompt-types.test.ts) check mandatory props, enum values, slot exclusion and compatibility with the original signatures.

The same [scoring policy](policy.md) applies. Both batches use the same parser, runtime schemas, local repairs and renderer. The preflight passed all 720 fixture checks. We rendered each answer in Chromium at 390 and 1,100 px. A browser failure at either width fails the attempt. The project assistant used task-specific evidence checks, rendered text, controls, opened panels, chart and table evidence and selected screenshots to assess the 249 eligible new answers. Review records hid attempt order, timing, usage and framework labels. The reviewer knew the new batch was entirely Intelligent UI. The review was internal and the tasks have informed development. No external judge or retries were used.

## Results

| Track    | Prompt  |       Final pass | All four | System | Mean input | Mean output | Mean total | Tokens per pass | Mean time |     P95 |
| -------- | ------- | ---------------: | -------: | -----: | ---------: | ----------: | ---------: | --------------: | --------: | ------: |
| Screens  | Release | 178/184 (96.74%) |    42/46 |  1,059 |      1,164 |      835.57 |   1,999.57 |           2,067 |    5.29 s | 11.86 s |
| Screens  | Typed   | 170/184 (92.39%) |    35/46 |  1,100 |      1,205 |      839.70 |   2,044.70 |           2,213 |    5.37 s | 12.24 s |
| Everyday | Release |   77/80 (96.25%) |    18/20 |  1,059 |   1,100.35 |       53.01 |   1,153.36 |           1,198 |    1.11 s |  1.48 s |
| Everyday | Typed   |   77/80 (96.25%) |    19/20 |  1,100 |   1,141.35 |       56.39 |   1,197.74 |           1,244 |    1.07 s |  1.78 s |

All four counts tasks with four successful attempts. System uses `o200k_base` on the message text. API input already includes the system message and cached tokens. Totals include failed attempts. The release subset used 302,204 input tokens (298,671 cached) and 157,985 output tokens. The new run used 313,028 input tokens (304,727 cached) and 159,016 output tokens. The extra 11,855 tokens include 10,824 from the longer prompt and 1,031 from completions.

### Failure review

| Stage                          | Screens, release → typed | Everyday, release → typed |
| ------------------------------ | -----------------------: | ------------------------: |
| Raw protocol diagnostic passes |                178 → 170 |                   77 → 76 |
| Both browser checks pass       |                180 → 172 |                   77 → 77 |
| Final task passes              |                178 → 170 |                   77 → 77 |

Raw diagnostics are independent of the final grade. The following IDs are zero-based indices within the new archive.

- Six screen responses omitted a required nested data series in at least one chart. See 135, 141, 175, 205, 252 and 253.
- Five screen responses showed a select without options. See 86, 102, 129, 213 and 249.
- Four responses supplied comma-separated numbers without JSON array brackets. See 212 in weather and 108, 185 and 262 in the everyday trend task.
- Two more screens passed browser checks but failed the content review. Inventory 1 displayed literal Markdown markers. University 95 compared Fall 2026 with Fall 2025 instead of the previous semester. Another university answer included an explicit 42-student change since the previous semester and passed.

The static everyday tasks stayed at 60/60. Bar charts went from 2/4 to 4/4, checklists from 3/4 to 4/4 and line charts from 4/4 to 1/4. All four successful bar responses were byte-identical. Four attempts per question do not establish a causal effect.

## Renderer replay

The SDK keeps the 1,059-token release prompt by default. The typed template remains available through `displayTemplate: "typed"`. We replayed both sets of 264 saved answers using the same updated renderer without sending any new model requests. The raw replies, strict protocol checks, token usage, provider timing and archived results remain unchanged. Results depend on these known samples.

| Prompt  | Track    | Original pass |      Replay pass | Original all four | Replay all four |
| ------- | -------- | ------------: | ---------------: | ----------------: | --------------: |
| Release | Screens  |       178/184 | 179/184 (97.28%) |             42/46 |           42/46 |
| Release | Everyday |         77/80 |   79/80 (98.75%) |             18/20 |           19/20 |
| Typed   | Screens  |       170/184 | 173/184 (94.02%) |             35/46 |           37/46 |
| Typed   | Everyday |         77/80 |     80/80 (100%) |             19/20 |           20/20 |

Eight additional answers passed with [chart data recovery](../../docs/normalizer.md#chart-data-in-display-mode). The two release bar charts and four typed answers contained complete numeric lists with missing brackets. One answer per batch placed complete data series immediately after an empty chart. All chart data came from the original output.

A ninth change corrected the evaluation of typed inventory response 1. The original capture showed the temporary Markdown fallback. Waiting for Markdown to finish revealed a valid heading, threshold and controls. This was a timing issue in the measurement. The archived grade remains unchanged. The [review notes](series-review.json) identify all nine decisions by response key. Unchanged answers keep their original content grades. The individual replay still checks both viewports and action probes.

Run `npm run benchmark:series` and open `output/replay-series/2026-12-21T03-33-08-801Z/comparison/index.html` for raw responses, prompts, screenshots and replay grades. This is an offline regression result. It cannot establish the pass rate of a future generation batch.

## Reproduce

Run `npm run benchmark:types` offline to replay both sets of 264 responses. Open `output/replay-types/2026-12-21T03-33-08-801Z/comparison/index.html` for both prompts, attempts, raw replies, grades, screenshots and CSV downloads. The replay checks the new report against the archive and compares release browser failures with the saved records. It reuses task reviews and original API timings.

`npm run benchmark:types:check` verifies the new plan without a key. Only `npm run benchmark:types:live` sends up to 264 billable requests for this study. The five-framework `benchmark:live` command retains its release system message.

Run ID `2026-12-21T03-33-08-801Z`. Manifest SHA-256 `212aaf7083db16cd3f59dbce106978086cc7f550bd907b05454ca36bbc65af1c`.
