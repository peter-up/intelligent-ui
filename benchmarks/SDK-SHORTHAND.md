# Live shorthand comparison

**The new responses were shorter and faster, but fewer met the task requirements.** SDK Minimal was more reliable than SDK Compact in both runs. The comparison uses the same 46 English tasks, 70 components and four attempts per task. The new run contains 368 fresh GPT-6 Luna responses. It does not use the offline encoder to shorten model output.

[Interactive explorer](http://127.0.0.1:4174/?study=sdk-v2) · [New responses](archive/sdk-v2.json.gz) · [Earlier study and replay](SDK.md) · [Counting code](openui/adoption.ts)

## Task success and stability

| Prompt  | Batch                              | Strict | Both widths |     Task passes | 4/4 tasks | 0/4 tasks |
| ------- | ---------------------------------- | -----: | ----------: | --------------: | --------: | --------: |
| Minimal | Original generation                |    136 |         180 | 177/184 (96.2%) |     41/46 |         0 |
| Minimal | Original responses, renderer fixes |    136 |         184 | 181/184 (98.4%) |     44/46 |         0 |
| Minimal | Fresh shorthand generation         |    145 |         151 | 135/184 (73.4%) |     20/46 |         4 |
| Compact | Original generation                |     13 |         165 | 123/184 (66.8%) |     22/46 |        10 |
| Compact | Original responses, renderer fixes |     13 |         181 | 169/184 (91.8%) |     39/46 |         1 |
| Compact | Fresh shorthand generation         |    102 |         113 | 106/184 (57.6%) |     14/46 |         6 |

Strict and browser counts each have 184 attempts as the denominator. The renderer-fix row is the closest prior baseline because it includes recovery work that predates the child-contract refactor. It reuses the earlier raw responses and measurements. The replay includes the [forecast data corrections for 218 and 353](SDK.md#replay-after-renderer-fixes).

| Successful attempts per task |   0 |   1 |   2 |   3 |   4 |
| ---------------------------- | --: | --: | --: | --: | --: |
| New Minimal                  |   4 |   1 |   9 |  12 |  20 |
| New Compact                  |   6 |   8 |  12 |   6 |  14 |

## What the model actually wrote

| Prompt  | At least one attempted | At least one valid | All attempted short forms valid¹ | Valid uses / eligible tags | Valid use and task pass |
| ------- | ---------------------: | -----------------: | -------------------------------: | -------------------------: | ----------------------: |
| Minimal |        168/184 (91.3%) |    167/184 (90.8%) |                          158/184 |          914/1,234 (74.1%) |                 125/184 |
| Compact |        174/184 (94.6%) |    164/184 (89.1%) |                          114/184 |        1,178/1,390 (84.7%) |                  96/184 |

¹ At least one detected attempt and no detected invalid attempt. A scanner warning can hide a malformed attribute. Four new responses had such warnings and all four failed the task. All 368 responses remain in the response-level denominators. No recognized owner shorthand appeared in either earlier SDK batch.

We scan original tags, excluding fenced examples and parser-generated nodes. A candidate counts as valid if its complete subtree parses in strict mode without recovery. Inner and outer tags are counted separately in tag statistics. A valid Select inside a conflicting Form counts for Select alone. Text recovery aliases, ordinary JSX nesting and automatic repairs do not count. The earlier and new responses are measured with the same detector.

| Component | Minimal valid / attempts | Compact valid / attempts |
| --------- | -----------------------: | -----------------------: |
| Table     |                  429/429 |                  500/503 |
| Select    |                  154/154 |                  218/218 |
| Form      |                  214/227 |                  158/250 |
| Buttons   |                    40/40 |                  108/108 |
| ListBlock |                    36/36 |                    34/34 |

## API usage and timing

| Prompt         | System | Mean input | Mean output | Mean total | Mean first text | Mean total time |      P95 | Tokens per pass |
| -------------- | -----: | ---------: | ----------: | ---------: | --------------: | --------------: | -------: | --------------: |
| Minimal before |  1,008 |      1,113 |         882 |      1,995 |          809 ms |         6.196 s | 12.472 s |           2,074 |
| Minimal now    |  1,067 |      1,172 |         786 |      1,958 |          815 ms |         4.705 s |  9.742 s |           2,669 |
| Compact before |    524 |        629 |         816 |      1,445 |        1,223 ms |         6.033 s | 12.908 s |           2,162 |
| Compact now    |    644 |        749 |         583 |      1,332 |          837 ms |         4.342 s |  9.845 s |           2,313 |

System is a local o200k_base count of the exact prompt body and is included in API input. Input, cached input and output come from provider usage. Mean totals round independently. Tokens per pass include every attempt in the numerator and use the original live task scores as denominators. For reference, the earlier renderer-fix scores would give 2,028 and 1,573 tokens per pass on the same prior usage. No new provider usage is attributed to replay.

- Minimal used 215,648 input tokens (209,472 cached) and 144,655 output tokens. Output fell 10.9%, while input rose 5.3%. Total tokens fell 1.9%.
- Compact used 137,816 input tokens (none cached) and 107,355 output tokens. Output fell 28.5%, while input rose 19.1%. Total tokens fell 7.8%.

Earlier Minimal had 153,180 cached input tokens. Earlier Compact had none. Timing covers generation only. Cache hits, service conditions, timestamps and the sampled answers differ. These are measured differences between runs. The experiment cannot isolate the causal effect of shorthand or predict charges.

For matched task and repeat positions where both the earlier renderer-fix result and the fresh answer passed, mean output fell from 876 to 780 tokens for Minimal (133 pairs) and from 732 to 519 for Compact (102 pairs). This selected subset excludes failed attempts.

## Why responses failed

- **Conflicting submit controls.** 10 Minimal and 56 Compact answers included a Form with both a submit attribute and an explicit button or group. All failed. The conflicting form can be inside a tab, as in answer 81. The current contract rejects competing submission definitions.
- **Button type.** 20 Minimal answers used `type="action"` on Button. This value belongs to a table column. An example is answer 48.
- **Pie charts.** 22 Compact answers nested Slice tags in a PieChart without the required values array, including answer 18.

These counts can overlap. Of 264 answers that cleared browser checks, 23 failed task review. For example, answer 3 showed Reorder as static text and answer 81 opened panels with form errors. The next focused experiment should retain Table and Select shorthand, eliminate conflicting form instructions and explicitly scope action and pie chart attributes.

## Reproduce

The earlier run was `2026-12-20T14-59-20-728Z`. The fresh run was `2026-12-20T16-02-53-171Z`. All new requests completed, with no replacements. All system messages and task text were English. The request order and per-task repeats match exactly. Each prompt went first twice per task. Model settings were GPT-6 Luna, temperature 0.7, reasoning effort none, a 16,384-token completion limit and up to ten concurrent requests.

Both 1100 px and 390 px renderings must pass. We used the same assisted review method with requirement checks, extracted text, controls, data summaries, opened panels and selected screenshots. This is a development-set assessment by the assistant involved in implementation. No independent reviewers or external backend operations were used. Four attempts per task give limited evidence about repeatability.

After `npm ci` and `npx playwright-core install chromium`, run `npm run benchmark:sdk:shorthand` for the new offline replay. Open `output/replay/2026-12-20T16-02-53-171Z/rendered/index.html` for the 736 screenshots. The replay verifies original scores and reuses saved semantic judgments. Run `npm run benchmark:build` then `npm run benchmark:preview` for the paired CSV and live local explorer. The CSV pairs by prompt, task and repeat. Locations use component@line:column and a trailing exclamation mark marks a rejected attempt. The separate `benchmark:sdk:live` command is billable.
