# One recommended syntax per component

**A had the best task success and repeatability. C produced the fewest tokens. B returned fastest.** We kept the Display renderer, validation, recovery, UI adapter and 70-component runtime catalog unchanged. Only C generated new responses. A and B replay 184 SDK Minimal answers each.

[Explore individual responses](http://127.0.0.1:4174/?study=abc) · [Download the combined archive](archive/abc.json.gz) · [Prompt definitions](../packages/react/src/protocol/catalog/presentation.ts)

## Same renderer, different prompts

| Group | System prompt                            |  Strict | Desktop and mobile |     Final task pass |   4/4 |  0/4 |
| ----- | ---------------------------------------- | ------: | -----------------: | ------------------: | ----: | ---: |
| A     | Original typed catalog                   | 136/184 |            184/184 | **181/184 (98.4%)** | 44/46 | 0/46 |
| B     | Mixed composition and shorthand guidance | 145/184 |            151/184 |     135/184 (73.4%) | 20/46 | 4/46 |
| C     | One recommended spelling per component   | 138/184 |            181/184 |     166/184 (90.2%) | 37/46 | 0/46 |

C gained 42 paired passes and lost 11 against B, a net gain of 31. Against A it gained 3 and lost 18. A successful task requires both browser widths to work and the visible controls and content to fulfill the brief. Strict checks retain the upstream structural assertions. For example, a form containing short button groups can work even when a strict form-slot check fails.

| Group | 0 passes | 1 pass | 2 passes | 3 passes | 4 passes |
| ----- | -------: | -----: | -------: | -------: | -------: |
| A     |        0 |      0 |        1 |        1 |       44 |
| B     |        4 |      1 |        9 |       12 |       20 |
| C     |        0 |      2 |        5 |        2 |       37 |

## Shorthand adoption

| Group | Responses with a valid short form | Valid uses / eligible tags | Form | Buttons | Table | Select |
| ----- | --------------------------------: | -------------------------: | ---: | ------: | ----: | -----: |
| A     |                             0/184 |                    0/1,848 |    0 |       0 |     0 |      0 |
| B     |                   167/184 (90.8%) |                  914/1,234 |  214 |      40 |   429 |    154 |
| C     |                   171/184 (92.9%) |                  920/1,247 |    0 |     202 |   429 |    137 |

The [scanner](openui/adoption.ts) counts a response once if it contains at least one independently parseable short subtree in the raw model output. Eligible tags are source tags that support a short spelling. Nested tags count separately. Recovery and generated nodes do not count. A malformed attribute can prevent an attempted spelling from being detected. In C, two invalid Table literals contained numeric separators and were not counted as valid. The full answers still count toward the 184 attempts.

C demonstrates a composed Form with a short Buttons child. The Table example puts the action type inside a column descriptor. PieChart uses labels and values. All 184 C requests completed with English instructions and output. We sent no retries. B had ten responses with submit conflicts and twenty with the unsupported Button action type. Neither pattern appeared in C. A and B both use Minimal, so the earlier Compact-specific PieChart failures are outside this comparison.

## Tokens and latency

| Group | System | Mean input | Mean output | Mean total | Tokens per pass | Mean first text | Mean duration |      P95 |
| ----- | -----: | ---------: | ----------: | ---------: | --------------: | --------------: | ------------: | -------: |
| A     |  1,008 |      1,113 |         882 |      1,995 |           2,028 |          809 ms |       6.196 s | 12.472 s |
| B     |  1,067 |      1,172 |         786 |      1,958 |           2,669 |          815 ms |       4.705 s |  9.742 s |
| C     |  1,062 |      1,167 |         716 |      1,883 |           2,087 |          895 ms |       5.381 s | 11.723 s |

| Group | API input | Cached subset | API output |   Total |
| ----- | --------: | ------------: | ---------: | ------: |
| A     |   204,792 |       153,180 |    162,315 | 367,107 |
| B     |   215,648 |       209,472 |    144,655 | 360,303 |
| C     |   214,728 |       208,557 |    131,789 | 346,517 |

System counts the message body with o200k_base. The provider input already includes system tokens, user text, formatting and cache hits. Tokens per pass divide total input plus output across all attempts by task passes. Latency measures original generation time, excluding rendering. C used 18.8% fewer output tokens than A and 8.9% fewer than B. Its total tokens per successful answer were 2.9% higher than A. On 163 paired A/C passes, output averaged 834 vs 677 tokens. On 124 paired B/C passes it averaged 764 vs 699.

## Remaining C failures

Three answers failed a browser check. Two power tables contained invalid number literals, and a transfer form had an ambiguous input slot. Of the 15 additional review failures, 11 showed a table action as text, two offered static labels instead of filters, and two gave a two-hour posting window instead of a single best hour. Inspect the task and controls in the explorer. The screenshot report uses combined zero-based indices 0–183 for A, 184–367 for B and 368–551 for C.

## Provenance and limitations

The [assembler](openui/abc.ts) matches by brief and repeat and verifies the original timestamps, 46 English briefs, model and generation settings. A comes from [the first SDK run](SDK.md) `2026-12-20T14-59-20-728Z`, B from [the shorthand run](SDK-SHORTHAND.md) `2026-12-20T16-02-53-171Z`, and C from `2026-12-20T16-18-12-218Z`. Each uses GPT-6 Luna, temperature 0.7, reasoning effort none and a 16,384-token completion limit. We rendered all 552 answers at 1100 and 390 pixels and retained existing semantic decisions on the controls. A uses the earlier review corrections for the updated renderer. The assistant involved in development reviewed C using browser evidence, controls, charts, tables, opened panels and selected screenshots. This was assisted review on a known task set. Backend actions were outside scope.

The source hashes and runtime contract projection were checked before generation and after replay. Generation times, cache hits and request scheduling differ across the original batches. C changes both wording and examples. These observations cannot isolate the effect of any one instruction. Four attempts per task give a limited estimate of repeatability.

Run `npm run benchmark:abc` after dependencies and Chromium are installed. The offline replay verifies the frozen CSVs with saved decisions. Inspect `output/replay/2026-12-20T16-18-12-218Z/rendered/index.html`. The [local explorer](http://127.0.0.1:4174/?study=abc) provides the three system messages, original output and source-index mapping via the shorthand CSV. Run `npm run benchmark:abc:plan` for the C-only plan. Only `npm run benchmark:abc:live` sends up to 184 new billable requests for this study. Use `npm run benchmark:abc:assemble -- <C-run-id>` to join a completed run with the controls in `output/abc/runs`, then set `IUI_REPLAY_ROOT=output/abc/runs` for the [review steps](README.md).
