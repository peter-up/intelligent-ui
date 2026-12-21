# Markdown and UI in the default Display prompt

The original mixed prompt passed **176 of 184** screen requests. Original A passed **181 of 184** on the same renderer. In a separate chat exercise, the default matched the intended format in **50 of 60** replies. Of those 50, **44** also passed the display and interaction checks. [Inspect screens](http://127.0.0.1:4174/?study=mixed) · [Inspect chat replies](http://127.0.0.1:4174/daily.html)

## Spaced tag replay

Two standup answers (292 and 359) contained `< Card`. After the scanner repair, both widths show the date, missing count, teammate updates, blocker and post form. The post buttons produced local feedback. Replaying the 368 original answers increased the mixed prompt from **176/184 to 178/184 (96.7%)** and the number of tasks passing every attempt from **40/46 to 41/46**. Original A remained at 181/184 and 44/46. Usage and latency still refer to the original generation. [Original CSV](http://127.0.0.1:4174/mixed-original-results.csv) · [Replay CSV](http://127.0.0.1:4174/mixed-results.csv) · [Review notes](archive/syntax-review.json)

## Original screen tasks

We generated 184 English answers with the original mixed prompt and replayed the 184 original SDK Minimal answers from [A](ABC.md). Only the introduction changed. Both use 70 components, identical component signatures and examples, and the same 46 English Generative UI Bench tasks with four attempts each. Both use GPT-6 Luna with temperature 0.7, reasoning effort `none` and a 16,384 completion token limit.

| Measure                                        |        Original A |           Default |
| ---------------------------------------------- | ----------------: | ----------------: |
| Browser checks at 1100 and 390 px              |           184/184 |           178/184 |
| Task pass                                      |   181/184 (98.4%) |   176/184 (95.7%) |
| Passed on first attempt                        |             46/46 |             45/46 |
| Passed at least once                           |             46/46 |             46/46 |
| Passed all four times                          |     44/46 (95.7%) |     40/46 (87.0%) |
| Tasks with 0, 1, 2, 3, 4 passes                |    0, 0, 1, 1, 44 |    0, 0, 2, 4, 40 |
| System tokens per call                         |             1,008 |             1,068 |
| Mean input including system                    |             1,113 |             1,173 |
| Mean output                                    |               882 |               872 |
| Mean total                                     |             1,995 |             2,045 |
| Total input / cached subset                    | 204,792 / 153,180 | 215,832 / 209,655 |
| Total output                                   |           162,315 |           160,504 |
| Total tokens per task pass, including failures |             2,028 |             2,138 |
| Mean time to first text                        |            809 ms |            791 ms |
| Mean / median completion time                  |  6,196 / 4,956 ms |  5,716 / 4,444 ms |
| P95 completion time                            |         12,472 ms |         12,517 ms |

The original mixed prompt passed more attempts on two tasks, fewer on six and the same number on 38. Both bank and standup passed twice. The city, streaming, learning and plant tasks passed three times each. In the hardest band, mean output grew from 1,852 to 2,006 tokens even though the overall mean fell. The provider reports input, cached input and completion tokens. System counts use `o200k_base` on the message body. Timings measure the original model calls. The two batches ran at different times with 74.8% and 97.1% of input tokens cached. The timing difference cannot be attributed to the prompt alone.

The browser checks caught six failures, including an empty selector, missing chart data and component errors. Two more standup answers showed literal `< Card` markup above the content on both screens. The assistant reviewed browser evidence including extracted text, charts, controls, panels and selected screenshots. Local actions do not confirm backend behavior. The development team has used these tasks to tune the renderer. This is a project evaluation with a historical control.

The older strict validator expects a UI-only screen. It flagged `extra-prose` in 173 new responses. The final score allows Markdown and requires both browser checks and visible task coverage. Independently, the [format classifier](openui/modality.ts) identified 174 mixed replies, five UI-only replies and five with parser diagnostics. In 95 mixed replies, every nonblank Markdown line was a heading beginning with one to six hash marks. All 184 A replies used UI alone.

## Everyday chat

We wrote [15 single-turn requests](openui/daily.ts) before generation, with five topics per format and four attempts per request. The subjects were a lunch poll, a newsletter, tea sales, packing and study progress. The same 1,068-token default accompanied each English request. The expected format and rubric stayed local. Only the default was tested on these questions.

| Target   | Markdown |  UI | Mixed | Correct format | Usable |  Both | All four correct | All four both |
| -------- | -------: | --: | ----: | -------------: | -----: | ----: | ---------------: | ------------: |
| Markdown |       20 |   0 |     0 |          20/20 |  16/20 | 16/20 |              5/5 |           4/5 |
| UI       |        6 |  12 |     2 |          12/20 |  13/20 | 11/20 |              3/5 |           2/5 |
| Mixed    |        2 |   0 |    18 |          18/20 |  17/20 | 17/20 |              4/5 |           3/5 |
| Total    |       28 |  12 |    20 |          50/60 |  46/60 | 44/60 |            12/15 |          9/15 |

Plain text counts as Markdown. Registered components mixed with top-level prose or headings count as mixed. Text inside a card belongs to the UI. Fenced examples count as prose. Two usable polls included introductory text and therefore missed the UI-only target. The classifier looks at structure, so even a single heading can qualify.

[Browser probes](openui/daily-actions.ts) check selection changes, form payloads, progress actions and chart data at both widths. The [report](openui/daily-report.ts) also checks for visible TeX and rendering errors. Six packing replies used disabled Markdown checkboxes. Two lunch polls only listed options. Two charts lacked values. Four percentage calculations correctly gave 50% but showed raw TeX. These checks measure the tested behaviors, with no independent human grading. Five requests per class are too few to estimate general chat performance.

The 60 calls used 66,336 input tokens including 65,682 cached tokens, plus 4,447 output tokens. Mean first text was 790 ms and mean total time was 1,228 ms.

## Renderer update on archived replies

The [next mixed version](everyday/previous.txt) mentions controls for polls, checklists and forms and clarifies that series charts need data. It used 1,068 system tokens. See the later [Markdown First comparison](everyday/README.md). All generation results above use the previous wording.

We ran the same 60 answers with the original user question available locally. The renderer recovered six checklists, two polls and two complete chart series. KaTeX displayed the four percentage calculations. Browser usability improved from **46/60 to 60/60** and the number of requests passing usability on every attempt rose from 9/15 to 15/15. Raw format selection stayed at 50/60. The intersection of correct raw format and usability increased from 44/60 to 50/60. The screen replay matched all 368 prior results.

The [updated chat replay](http://127.0.0.1:4174/daily-fixed.html) uses the same browser checks with additional visible fraction and percentage checks. The 14 previously failing cases informed the fixes. This is a regression check, with no new model calls or independent estimate of prompt quality.

## Replay

After installing dependencies and Chromium per [the guide](../REPRODUCE.md), run the following commands without an API key.

```sh
npm run benchmark:mixed
npm run benchmark:daily
npm run benchmark:daily:fixed
npm run benchmark:build
npm run benchmark:preview
```

The replay compares per-response CSVs and summaries to the archives and recreates both screenshot sets. Run the daily replay before building the dashboard to include its screenshots. The chat report also works without screenshots. Open `output/replay/<id>/rendered/index.html` for each run.

- [Screen archive](archive/mixed.json.gz) uses `2026-12-20T17-01-19-003Z`. Each control retains its original index, text, API usage and timing.
- [Chat archive](archive/daily.json.gz) uses `2026-12-20T17-03-38-909Z`. The 60 answers come from separate calls. The two studies used **244 new requests** in total.

Run `npm run benchmark:mixed:plan` and `npm run benchmark:daily:plan` to inspect the unbilled request plans. The [generation runner](openui/run.ts) requires an explicit `--live` flag for paid generation. [Assembly](openui/abc.ts) accepts a screen run ID followed by `--mixed` to combine it with A.
