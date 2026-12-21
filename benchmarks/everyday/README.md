# Everyday display with Markdown First

**Both prompts passed 60/60 static tasks.** Markdown First used 2.5% fewer output tokens for these tasks. Across all 20 questions the previous prompt retained 80/80. Markdown First originally passed 75/80 and now passes **79/80 (98.75%)** after offline renderer recovery.

[Compare the rendered answers](http://127.0.0.1:4174/everyday.html) · [Questions and rubrics](questions.ts) · [Raw answers](../archive/everyday.json.gz) · [Results CSV](http://127.0.0.1:4174/everyday-results.csv) · [Summary CSV](http://127.0.0.1:4174/everyday-summary.csv)

## What changed

The baseline is the [mixed prompt immediately before this change](previous.txt), which already recommends Markdown for prose and static lists. [Markdown First](../../prompts/generated-display.txt) makes Markdown the default for text, headings, lists and simple tables. Only the introductory paragraph differs. Both prompt bodies retain the same 70 standard components, signatures, example, safety instructions and nesting guidance. This comparison is separate from [the earlier UI-only A control](../MIXED.md).

## Renderer replay

We reused all 160 model outputs and checked 320 desktop and mobile views. [The six review changes across two studies](../archive/syntax-review.json) are separate from the original archives. [Original CSV](http://127.0.0.1:4174/everyday-original-results.csv) · [Replay CSV](http://127.0.0.1:4174/everyday-results.csv)

| Markdown First               | Original | Replay |
| ---------------------------- | -------: | -----: |
| Task passes                  |    75/80 |  79/80 |
| Tasks passing all four times |    18/20 |  19/20 |
| Controls and charts          |    15/20 |  19/20 |
| Static subtotal              |    60/60 |  60/60 |

- Responses 50 and 158 had an unsupported `Checklist` wrapping a valid checkbox group. All four items now toggle independently.
- Responses 65 and 98 contained `< Form`. The forms now render without leaked markup and the choices are mutually exclusive.
- Response 30 remains a failure. The three `FollowUpItem` buttons still emit independent actions. The renderer does not turn a valid `FollowUpBlock` into a radio group.

The original 92,162 total tokens now correspond to 1,167 tokens per passing attempt, down from 1,229. The paired successful subset now has 79 pairs, with mean output of 52.72 and 51.80 tokens. These changes reflect the renderer and review of known failures. All generation measurements are unchanged.

## Original generation results

| Prompt         | Task passes | Tasks passing 4/4 | System | Mean input | Mean output | Mean total | Mean first text | Mean completion | Median |      P95 |
| -------------- | ----------: | ----------------: | -----: | ---------: | ----------: | ---------: | --------------: | --------------: | -----: | -------: |
| Previous mixed |       80/80 |             20/20 |  1,068 |   1,109.35 |       53.23 |   1,162.58 |          798 ms |        1,113 ms | 999 ms | 1,582 ms |
| Markdown First |       75/80 |             18/20 |  1,059 |   1,100.35 |       51.68 |   1,152.03 |          733 ms |          983 ms | 908 ms | 1,335 ms |

| Group               | Previous passes | New passes | Previous output | New output | Previous mean time | New mean time |
| ------------------- | --------------: | ---------: | --------------: | ---------: | -----------------: | ------------: |
| Short answers       |           20/20 |      20/20 |           47.20 |      43.65 |           1,162 ms |        938 ms |
| Lists and agendas   |           20/20 |      20/20 |           38.50 |      36.50 |           1,032 ms |        872 ms |
| Simple tables       |           20/20 |      20/20 |           52.50 |      54.65 |           1,089 ms |      1,045 ms |
| Static subtotal     |           60/60 |      60/60 |           46.07 |      44.93 |           1,094 ms |        952 ms |
| Controls and charts |           20/20 |      15/20 |           74.70 |      71.90 |           1,171 ms |      1,077 ms |

The static subtotal averaged 1,111.6 input tokens for the baseline and 1,102.6 for Markdown First. Pure Markdown accounted for 54/60 and 55/60 static answers respectively. Total static tokens fell by 0.88%. Both versions already used very little UI for ordinary text. The table prompts sometimes produced more verbose component output.

Across all 80 calls per arm the previous version used 88,748 input tokens including 86,730 cached, plus 4,258 output tokens. Markdown First used 88,028 input tokens including 86,019 cached, plus 4,134 output tokens. Aggregate tokens per successful attempt rose from 1,163 to 1,229 when the failed attempts were included. Among the 75 matched pairs where both passed, mean output fell from 49.17 to 48.19 tokens.

## Scoring

We wrote 20 new single-turn English requests before generation. The four groups have five questions each. The [runner](../openui/run.ts) interleaves GPT-6 Luna requests with two messages, one system and one user. Each arm went first twice per task. Only the question text was sent as the user message. We used temperature 0.7, reasoning effort `none`, a 16,384-token completion limit, streaming and up to ten concurrent calls. Run `2026-12-21T00-15-07-296Z` contains 160 complete generations. An initial connection attempt stopped after four transport errors with no response or usage received. We restarted the complete plan over IPv4 before collecting the results.

Browser checks used the same Display renderer, local request recovery and shadcn/ui adapter for both arms. We rendered every answer at 1,100 and 390 px. [Probes](probes.ts) check visible tables, numerical chart data and marks, progress, button events, selection and checkbox behavior. During verification we found that native form inputs duplicated Radix controls in the initial count. We switched to accessible roles and reran the full set on both widths. No model output changed. An answer must pass both layouts and satisfy the visible task rubric. The project assistant inspected the rendered content grouped by question with hashed identifiers, control evidence and selected screenshots. The [review file](report.ts) uses deterministic hashes to associate grades with raw text. This is an internal review, with no independent human or model judge.

- Three baseline bar charts omitted their series. The standard renderer recovered all values from the exact label-number pairs in the user messages. These passed the visible chart and data checks.
- Markdown First passed the poll once in four tries. Two answers exposed malformed opening Form tags and one displayed three standalone buttons without a mutually exclusive selection.
- Markdown First passed the checklist twice in four tries. Two answers wrapped controls in an unsupported Checklist tag. The renderer isolated the unknown subtree.
- Both arms passed all progress and chart tasks. There was no backend submission test.

System tokens use `o200k_base` on the prompt body. API input includes the system message and cached tokens. Totals include failures. Latency measures the original request through the end of streaming. Replays preserve timing and token usage. Reported percentiles use nearest rank. A 4/4 pass measures consistent task success across repeats. Only 20 distinct questions were sampled. Latency and failure differences may vary on other runs.

## Reproduce locally

From the repository root after installing dependencies and Chromium, run

```sh
npm run benchmark:legacy:everyday:plan
npm run benchmark:legacy:everyday
npm run benchmark:build
npm run benchmark:preview
```

The first two commands validate the plan and replay the archive without an API key. Open `output/replay-everyday/2026-12-21T00-15-07-296Z/rendered/index.html`. The replay verifies the result and summary CSVs. Building the dashboard after replay embeds the 320 screenshots. The nine older archives remain in their own replay suite.

For a separate paid run, `npm run benchmark:legacy:everyday:live` makes up to 160 requests. Run `npx tsx benchmarks/openui/visual.ts <id>` and then `npx tsx benchmarks/everyday/report.ts <id>`. Review `output/openui/<id>/rendered/review.json` against the rubrics and save `output/openui/<id>/reviews.json` with each key mapped to `pass` or a short reason for failure. Run the report command again to combine the reviews and browser checks.
