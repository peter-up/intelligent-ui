# Full or shorter prompts?

**Full was the most reliable configuration in this run.** Minimal used 35.9% fewer tokens per answer on average. It passed 167 of 184 attempts and completed all four attempts on 35 of 46 tasks, five fewer than Full. Compact and Minimal were one successful response apart.

| Prompt      | System | Mean input | Mean output | Mean total | Browser |       Task pass | All 4 | Mean time |     P95 |
| ----------- | -----: | ---------: | ----------: | ---------: | ------: | --------------: | ----: | --------: | ------: |
| Full        |  2,605 |      2,710 |       1,068 |      3,778 | 184/184 | 175/184 (95.1%) | 40/46 |    7.50 s | 16.30 s |
| Compact     |  1,686 |      1,791 |         909 |      2,700 | 179/184 | 166/184 (90.2%) | 36/46 |    6.41 s | 14.00 s |
| Minimal     |  1,199 |      1,304 |       1,117 |      2,421 | 178/184 | 167/184 (90.8%) | 35/46 |    6.55 s | 14.13 s |
| SDK Minimal |    880 |        985 |         870 |      1,855 |  96/184 |  93/184 (50.5%) | 14/46 |    5.38 s | 12.02 s |
| Names Only  |    274 |        379 |         835 |      1,214 |  18/184 |   18/184 (9.8%) |  3/46 |    5.52 s | 13.04 s |

The columns show tokens per generation. System uses o200k_base on the literal message body. Input and output come from the API. Input already includes the system text, the task, message framing and cache hits. Averages round independently. Mean time and P95 measure streamed generation through completion, excluding rendering. Total for this batch was **1,319,096 input** and **882,920 output** tokens. This comparison measures token usage. Pricing and cache discounts are outside its scope.

Dividing total input plus output across all attempts by the number of passes gives **2,667 tokens per successful response for Minimal**, 2,993 for Compact, 3,670 for SDK Minimal, 3,972 for Full and 12,405 for Names Only. This includes failed attempts. It is a descriptive ratio for these tasks. It does not model a retry policy or price discounts.

## Renderer update on the same answers

The original 920 responses were rendered again at 1100 and 390 px. The project assistant reviewed changed outcomes and retained the other judgments. This fixes issues found in these responses and does not establish performance on unseen answers. No new generation latency or token usage was measured.

| Archived prompt | Original task pass | Updated task pass | Original 4/4 | Updated 4/4 |
| --------------- | -----------------: | ----------------: | -----------: | ----------: |
| Full            |            175/184 |   183/184 (99.5%) |        40/46 |       45/46 |
| Compact         |            166/184 |   173/184 (94.0%) |        36/46 |       39/46 |
| Minimal         |            167/184 |   173/184 (94.0%) |        35/46 |       37/46 |
| SDK Minimal     |             93/184 |   102/184 (55.4%) |        14/46 |       17/46 |
| Names Only      |             18/184 |     18/184 (9.8%) |         3/46 |        3/46 |

Browser passes rose from 655 to 664. Of 30 recovered tasks, 21 had escaped labels and nine had plain text inside Label. Case 727 still lacks a vegetarian filter. Case 842 still has static platform chips. No previously passing task regressed. The [review changes](archive/display-review.json) identify the responses and the expected report hashes.

Run `npm run benchmark:prompts:fixed` to check the updated renderer and `npm run benchmark:prompts:replay` to check the original [rule snapshot](archive/display-rules-v1.json). Compare the two views in the [local explorer](http://127.0.0.1:4174/?study=prompts#display-fixes). The subsequent archived SDK Minimal and SDK Compact instructions used 1,008 and 524 tokens for 70 components. See the [new SDK comparison](SDK.md) for the separate live run. Names Only refers to the old 274-token compact setting.

## Original prompt treatments

All five variants used the same 70 standard components, English tasks and English instructions. The [archive](archive/prompts.json.gz) contains the exact prompt strings. The [builders](openui/variants.ts) now use the revised SDK templates for the last two treatments. The first three are study treatments. SDK users should check the mapping below before choosing a verbosity setting.

| Treatment   | Source and content                                                                                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Full        | The English Display benchmark prompt, typed component signatures, descriptions, nesting hints and two worked examples                  |
| Compact     | Full with the description suffix removed from every component line. This also removes prose nesting hints. Both examples remain        |
| Minimal     | Compact with both worked examples removed                                                                                              |
| SDK Minimal | `promptFor({mode:"display", components: standardNames, verbosity:"minimal"})`. Grouped signatures, shorter rules and one short example |
| Names Only  | The same SDK call with `verbosity:"compact"`. Grouped names, shorter rules and one short example                                       |

The last two treatments change formatting, guidance and examples together. A particular token threshold cannot be isolated from these changes. The current Display default for an explicit list of standard components is SDK Minimal. Neither the detailed SDK preset nor an interactive DIL prompt was measured here.

## Stability and failure analysis

| Prompt      |  Strict | 0/4 | 1/4 | 2/4 | 3/4 | 4/4 | Mean first text | Cached input / total input |
| ----------- | ------: | --: | --: | --: | --: | --: | --------------: | -------------------------: |
| Full        | 159/184 |   0 |   0 |   3 |   3 |  40 |          830 ms |          498,088 / 498,640 |
| Compact     | 164/184 |   0 |   3 |   2 |   5 |  36 |          771 ms |          328,992 / 329,544 |
| Minimal     | 148/184 |   1 |   1 |   1 |   8 |  35 |          692 ms |          239,384 / 239,936 |
| SDK Minimal |  82/184 |  13 |   7 |   6 |   6 |  14 |          758 ms |           31,326 / 181,240 |
| Names Only  |  17/184 |  40 |   1 |   1 |   1 |   3 |          734 ms |                 0 / 69,736 |

All four attempts must pass to count a task as stable. The distribution counts tasks, with 46 per row. Cache usage differs sharply. The observed latencies apply to this request schedule.

| Prompt      |    B1 |    B2 |    B3 |    B4 |    B5 |
| ----------- | ----: | ----: | ----: | ----: | ----: |
| Full        | 38/40 | 38/40 | 40/40 | 31/32 | 28/32 |
| Compact     | 40/40 | 35/40 | 40/40 | 27/32 | 24/32 |
| Minimal     | 39/40 | 35/40 | 35/40 | 29/32 | 29/32 |
| SDK Minimal | 39/40 | 26/40 | 10/40 | 14/32 |  4/32 |
| Names Only  | 18/40 |  0/40 |  0/40 |  0/32 |  0/32 |

- **Full** passed every browser check. Eight answers showed escaped ampersands. One used static platform chips where a dashboard filter was needed.
- **SDK Minimal** had 88 browser failures. Of those, 70 had a Form diagnostic. The signature `ScatterSeries Form(name:string)` groups names with shared fields. This experiment does not establish the cause of the errors.
- **Names Only** passed 18 attempts, all in the easiest band. Of its 166 browser failures, 119 had a Col diagnostic and 109 had a Form diagnostic. These groups overlap.

## Reproduce and inspect

From a checkout with Node 24 and npm, run `npm ci`, `npx playwright-core install chromium` and `npm run benchmark:prompts:replay`. Open `output/replay/2026-12-20T14-25-30-923Z/rendered/index.html` for the two screenshots per answer, actual system prompts, raw responses and repair records. Use `npm run benchmark:build` and `npm run benchmark:preview` for the [English explorer](http://127.0.0.1:4174/?study=prompts).

The [archive](archive/prompts.json.gz) contains the 920 new responses from run `2026-12-20T14-25-30-923Z`. An interrupted batch that included Chinese templates was excluded in full. No responses from prior experiments were reused. Each task was sent four times to GPT-6 Luna with each prompt. The runner rotates the five prompts, uses temperature 0.7, reasoning effort none, a 16,384-token output cap and up to ten concurrent requests. Every request in the final batch completed.

All responses went through the same Display pipeline with validation-first normalization. Browser checks ran at 1100 and 390 pixels. The development assistant used automated checks of both widths, extracted text, controls, chart data, tables and opened panels, followed by closer review of flagged outputs and sampled screenshots. Of 655 answers that passed browser checks, 36 failed the task review. Replays reuse saved judgments. This is an assisted review, with no independent human panel, exhaustive pixel inspection or backend verification. Display has been tuned using earlier failures on these same tasks.

`npm run benchmark:prompts` validates the plan locally. **`npm run benchmark:prompts:live` submits up to 920 billable requests.** Use the [review procedure](README.md) with the resulting run ID. Never mix old and new responses in a run.
