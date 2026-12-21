# Intelligent UI · Default prompt, current renderer

[All batch metrics](default-summary.csv) · [Per-task changes](default-questions.csv) · [Raw answers and grades](../archive/display-default.json.gz) · [Default prompt](../../prompts/generated-display.txt) · [Scoring policy](policy.md)

The 264 new requests all completed with usage and a stop finish reason. The current renderer passed every everyday task on all four attempts. It missed seven screen attempts across five tasks. The screen pass count differs by just one from the previous generation run. These data do not establish a systematic improvement or regression.

## Comparison

Release is the Intelligent UI subset of the [five-framework release batch](README.md). Replay uses those exact same answers with the current renderer. Fresh uses the current renderer and newly generated answers. All three use the same 1,059-token default system message. Replays retain the original API usage and timing. All four counts questions that passed on every attempt. Input, output and total are means per attempt. Tokens per pass divides all tokens by the number of successful attempts.

| Track    | Batch   |        Task pass | All four |   Input | Output |   Total | Tokens per pass | First text |   Mean |     P95 |
| -------- | ------- | ---------------: | -------: | ------: | -----: | ------: | --------------: | ---------: | -----: | ------: |
| Screens  | Release | 178/184 (96.74%) |    42/46 |    1164 | 835.57 | 1999.57 |            2067 |     0.81 s | 5.29 s | 11.86 s |
| Screens  | Replay  | 179/184 (97.28%) |    42/46 |    1164 | 835.57 | 1999.57 |            2055 |     0.81 s | 5.29 s | 11.86 s |
| Screens  | Fresh   | 177/184 (96.20%) |    41/46 |    1164 | 851.11 | 2015.11 |            2095 |     0.98 s | 5.96 s | 13.15 s |
| Everyday | Release |   77/80 (96.25%) |    18/20 | 1100.35 |  53.01 | 1153.36 |            1198 |     0.83 s | 1.11 s |  1.48 s |
| Everyday | Replay  |   79/80 (98.75%) |    19/20 | 1100.35 |  53.01 | 1153.36 |            1168 |     0.83 s | 1.11 s |  1.48 s |
| Everyday | Fresh   |     80/80 (100%) |    20/20 | 1100.35 |  53.81 | 1154.16 |            1154 |     0.94 s | 1.24 s |  1.70 s |

The optional 1,100-token typed prompt is included separately in [the metrics CSV](default-summary.csv). Its earlier real batch passed 170/184 screens and 77/80 everyday requests. Replaying those outputs with the current renderer passed 173/184 and 80/80. Comparing only responses rendered with the current renderer, the default batch passed four more screens and tied the everyday pass count. Typed and default responses were generated at different times.

The API recorded 302,204 input tokens including 295,089 cached, and 160,910 completion tokens. All 463,114 tokens count toward the totals, including failures. The previous default generation batch used 460,189 tokens. System text was measured with o200k_base and is already included in input. Mean completion latency rose 12.6% for screens and 11.8% for everyday answers. The measurement covers the streaming API call through completion, excluding queueing and browser rendering. The earlier run interleaved five integrations, while the new run sent only Intelligent UI requests. Sampling, provider load and cache behavior may differ.

## Final rendering and content

Strict parsing succeeded on 177 screen answers and 79 everyday answers. Strict parsing is a diagnostic and does not determine the final grade. After local recovery, 180 screens and 80 everyday answers passed the browser checks. An internal assistant review of rendered evidence rejected three more screens. Four screen answers and one checklist passed with recorded repairs. Both the bar and line chart tasks passed 4/4. Complete output text was unique across all 184 screen responses and across 50 of the 80 everyday responses. Each attempt was a separate request. Four successful attempts are a consistency observation on this task set. Performance on new tasks may differ.

| Fresh index | Task          | Finding                                                                                    |
| ----------- | ------------- | ------------------------------------------------------------------------------------------ |
| 71          | SaaS overview | Each retry label was static Markdown, without an actionable control.                       |
| 95          | University    | The comparison used the same semester in different years.                                  |
| 130         | Factory       | Commas inside thousands such as `7,850` conflicted with array delimiters.                  |
| 141         | Factory       | The chart used underscore digit separators such as `3_180`.                                |
| 163         | Orders        | The status filter had no selectable options.                                               |
| 224         | Job posting   | An unclosed Callout swallowed subsequent content.                                          |
| 249         | University    | The comparison selector offered the previous semester but displayed no comparative values. |

## Reproduce without API calls

From the repository root with Node 24, run the following commands.

```sh
npm ci
npx playwright-core install chromium
npm run benchmark:default
```

Open `output/replay-v1/2026-12-21T08-35-19-356Z/rendered/index.html`. Select either track and click any attempt to inspect the user request, raw answer, system prompt, screenshots, diagnostics, grade and usage. The offline replay runs the browser checks at both widths, applies the recorded content reviews and checks the report and six CSVs against the archive. No API key is needed.

To browse the [default run](http://127.0.0.1:4174/v1/default/) next to the [five-framework comparison](http://127.0.0.1:4174/v1/), run `npm run benchmark:build` and then `npm run benchmark:preview`. The build includes any locally generated screenshots.

The [question CSV](default-questions.csv) reports passes out of four for each batch. The final column counts distinct raw outputs from the new run. In the [summary CSV](default-summary.csv), `release`, `replay` and `fresh` refer to the rows above. The two `typed-` rows use the [optional typed prompt](prompt-types.md). Each row is a separate track and treatment.

## Audit trail

- Source commit [4109486](https://github.com/peter-up/intelligent-ui/tree/410948605ea0b0ce9586b16905d7141ae7e6ea00). Fresh run `2026-12-21T08-35-19-356Z`. Previous run `2026-12-21T02-15-25-658Z`.
- Manifest SHA-256 `fbc862b8e98613b931c536323b405ec0431df173c6a81922e28a9a621c8d762f`. The local runner selected the 264 Display tasks from the v1 release plan and checked the original prompt, 70 tags, relative order, question strings and generation settings. Source hashes were verified after grading.
- GPT-6 Luna, temperature 0.7, reasoning effort none, streaming and 16,384 completion tokens maximum. Only the original English question and system message were sent. No retries or additional model judgments.
- Preflight passed 720 fixture checks. Chromium tested each response at 390 and 1100 px without external requests or prompt-based reconstruction. The 260 answers that passed both widths were checked against task rubrics using rendered text, chart, table, control and panel evidence, automated checks and selected screenshots. Review records hid attempt order, latency and usage. The reviewer knew which integration was tested. No independent judge or backend actions. These tasks have informed SDK development.
- Archive SHA-256 `6f54283bff7183660a0751d36a456e9283ad15f1f9b9fc6e9c1d7bce479a3dc3`. The compressed JSON contains the original manifest, request starts, raw replies and content grades in `files`, the scored `report`, six reference CSVs in `expected` and three run-specific scripts in `sources`. These scripts are retained as evidence. Offline replay uses the repository code. The shared visual runner and scorer now recognize the single-framework default experiment, so the replay can report changed source hashes for these files.
