# SDK Minimal vs SDK Compact

See the [live shorthand comparison](SDK-SHORTHAND.md) for 368 fresh answers generated after the child-contract refactor.

**SDK Minimal completed 177 of 184 attempts (96.2%).** It passed all four attempts on 41 of the 46 tasks. SDK Compact completed 123 attempts (66.8%) and passed all four on 22 tasks. Compact used 27.6% fewer total tokens per attempt. Including failed attempts, Minimal consumed fewer tokens per success.

[Open the local comparison](http://127.0.0.1:4174/?study=sdk) · [Frozen responses and scores](archive/sdk.json.gz) · [Prompt builder](../packages/react/src/server/prompt.ts)

## Replay after renderer fixes

**350/368 tasks passed after replay, up from 300/368.** We kept all 368 original answers and re-rendered each at 1100 and 390 pixels. Of 300 previously successful answers, 298 still passed. This development-set result does not estimate the live success rate of the new prompts.

| Prompt at generation |  Strict | Original browser | Current browser | Original task |    Current task | All 4 before → after |
| -------------------- | ------: | ---------------: | --------------: | ------------: | --------------: | -------------------: |
| SDK Minimal          | 136/184 |          180/184 |         184/184 |       177/184 | 181/184 (98.4%) |              41 → 44 |
| SDK Compact          |  13/184 |          165/184 |         181/184 |       123/184 | 169/184 (91.8%) |              22 → 39 |

The default shadcn/ui header now renders nested content. This recovered 30 tasks that previously passed both browser checks but missed requirements. Twenty-two more passed after recovering chart data, selector options and known variants. Strict validation still uses the original upstream schema. The [review delta](archive/sdk-review.json) records revised judgments and expected CSV digests. All remaining judgments are reused.

Response 176 had already been graded as a pass, but its plant output column was missing because the source contained the numeric literal `1_820`. The replay restores the five original values. The published baseline is preserved, and this correction is not counted as an extra pass.

The earlier replay reported 352 passes. Two forecasts (218 and 353) split apparent thousands into separate values. They supplied 14 values for seven labels and 18 values for nine labels. The chart previously dropped the excess, so a visible line hid a data error. The new checks reject both. The original generation results remain available.

Among the other 16 failures, 11 cases present static row labels instead of controls (2, 14, 37, 62, 105, 137, 170, 270, 281, 313 and 346). The others have ambiguous transfer fields (5), an interest form instead of registration (120), mixed-language content (167), contradictory percentages (193) or an incorrect semester comparison (343). No new actions, data, translations or labels were invented.

Use `npm run benchmark:sdk:fixed` and open `output/replay-fixed/2026-12-20T14-59-20-728Z/rendered/index.html`. To compare versions, open the [renderer comparison](http://127.0.0.1:4174/?study=sdk#display-fixes) and select an index such as 22, 31 or 131. Run `npm run benchmark:sdk:replay` to reproduce the original result using the [archived rules](archive/display-rules-v2.json) and property-only header.

The subsequent mixed-syntax SDK Minimal prompt used 1,067 system tokens for 70 components. Its Compact version used 644. See the [A/B/C study](ABC.md) for the next prompt revision. Both include additional structure guidance. The original inputs, token usage and latency below belong to the archived prompts. This replay made no generation requests.

## Original generation results

| Metric                          |     SDK Minimal |     SDK Compact |
| ------------------------------- | --------------: | --------------: |
| Strict structure and assertions |         136/184 |          13/184 |
| Both browser widths             |         180/184 |         165/184 |
| Task pass                       | 177/184 (96.2%) | 123/184 (66.8%) |
| All four attempts passed        |   41/46 (89.1%) |   22/46 (47.8%) |
| At least one pass               |           46/46 |           36/46 |
| System tokens per request       |           1,008 |             524 |
| Mean input tokens               |           1,113 |             629 |
| Mean output tokens              |             882 |             816 |
| Mean total tokens               |           1,995 |           1,445 |
| Input tokens, including cached  |         204,792 |         115,736 |
| Cached input tokens             |         153,180 |               0 |
| Output tokens                   |         162,315 |         150,150 |
| All tokens                      |         367,107 |         265,886 |
| Tokens per successful response  |           2,074 |           2,162 |
| Mean time to first text         |          809 ms |        1,223 ms |
| Mean completion time            |         6.196 s |         6.033 s |
| Median completion time          |         4.956 s |         4.747 s |
| P95 completion time             |        12.472 s |        12.908 s |

System tokens are the o200k_base count of the exact system message body. The provider's input count already includes the system message, the English task, framing and cached input. Totals add input and output once. Tokens per success divide all tokens by the number of successful responses, including the usage of failed attempts. The figures describe volume, not billing. Cache hits differed substantially. Times measure streamed model generation and exclude rendering and review.

## Repeatability

| Prompt      | 0/4 | 1/4 | 2/4 | 3/4 | 4/4 |
| ----------- | --: | --: | --: | --: | --: |
| SDK Minimal |   0 |   0 |   2 |   3 |  41 |
| SDK Compact |  10 |   3 |   1 |  10 |  22 |

Minimal won more attempts on 23 tasks, Compact won more on three and 20 tied. Each row counts tasks. Four observations per task provide a limited estimate of repeatability.

| Prompt      |    B1 |    B2 |    B3 |    B4 |    B5 |
| ----------- | ----: | ----: | ----: | ----: | ----: |
| SDK Minimal | 40/40 | 37/40 | 39/40 | 32/32 | 29/32 |
| SDK Compact | 30/40 | 11/40 | 31/40 | 26/32 | 25/32 |

## What failed before the fixes

Minimal had four browser failures (31, 71, 131 and 264). Three more missed the task. Response 120 offered a registration link instead of a registration action. Response 167 contained one mixed-language word in the advising table. Response 343 offered year-over-year comparisons for the same semester, missing the immediately preceding term.

Compact had 19 browser failures and 42 further task failures. A common problem was content inside a `CardHeader` element. The default view reads its title and subtitle props. In response 22 the model nested the newsletter description inside the header, leaving an input and button without an explanation. In response 2 reorder labels appeared as table text with no working reorder action. Structural diagnostics included 150 Compact responses with unexpected children and 42 Minimal responses with invalid form slots. The renderer can display some structurally invalid outputs. A visible shell can also omit essential information.

## Method and reproduction

Run `2026-12-20T14-59-20-728Z` used GPT-6 Luna for 368 new requests. Both templates used the same 70 standard components, English instructions, short example and 46 English [Generative UI Bench](https://github.com/thesysdev/generative-ui-bench) tasks. Minimal lists typed fields and selected optional props. Compact lists required prop names. The [runner](openui/run.ts) interleaved treatments so each went first twice per task. Temperature was 0.7, reasoning effort none, maximum output 16,384 tokens and concurrency up to ten. All 368 requests finished. No responses were replaced.

We used the then-current Display adapter with validation-first repairs at 1100 and 390 px. Both widths must pass browser checks. The development assistant then used requirement checks on visible text, controls, chart and table summaries, opened panels and selected screenshots. We accepted equivalent representations and required usable actions for action requests. A displayed link that can be copied counts as a way to share. A static action label alone does not. This is assisted review with sampled interactions, no independent human panel and no backend validation. These same tasks informed earlier SDK improvements.

From the repository root after `npm ci` and `npx playwright-core install chromium`, run `npm run benchmark:sdk:replay`. Inspect `output/replay/2026-12-20T14-59-20-728Z/rendered/index.html` for response details and 736 screenshots. The replay verifies the archived scores using saved judgments. For the explorer, run `npm run benchmark:build` and `npm run benchmark:preview`. The SDK study uses the current renderer. Earlier [five-prompt results](PROMPTS.md) remain separate. Only `npm run benchmark:sdk:live` submits this two-prompt study for up to 368 new billable requests.
