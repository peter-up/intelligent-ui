# Benchmark v1.0 · Initial generation

[Original explorer](http://127.0.0.1:4174/v1/original/) · [Original raw archive](../archive/v1.json.gz) · [Current results](README.md)

Run `npm run benchmark:v1:original` to restore the initial version in a temporary checkout and verify both tracks. The [original sources](../archive/v1-original.json.gz) are checked against the initial manifest. Run `npm run benchmark:v1:fixed` to rerender those same replies under the release candidate.

## Recorded experiment

Run `2026-12-21T01-37-23-517Z` generated **1,320 new English answers** with GPT-6 Luna, without replacement. All 1,320 calls ended with `stop` and returned usage. There were 5,464,156 input and 1,304,075 output tokens. Four attempts per task measure consistency across repeats. The 46 [Generative UI Bench](../../third_party/generative-ui-bench/briefs/briefs.ts) tasks contribute 920 responses. The 20 [everyday questions](../everyday/questions.ts) contribute 400. The static subtotal covers the first 15 everyday questions only.

The manifest includes the two-message request ingredients, exact question order, rubric metadata, package versions and 140 SHA-256 fingerprints. The system string is `systems[format]`. The sole user message is `questions.find(q => q.name === brief).prompt`, unchanged across formats. No rubrics, histories or answer keys were sent. We used temperature 0.7, reasoning effort none, streaming and a 16,384 completion token limit. The [generator](generate.ts) rotates framework order, spaces starts by 220 ms and caps concurrency at 16. No provider retry or model judge was used.

## Stages and evidence

| Screen tasks   | Raw protocol | Browser | Final | 4/4 | Reported repairs | Pass with repair | First text |     P95 |
| -------------- | -----------: | ------: | ----: | --: | ---------------: | ---------------: | ---------: | ------: |
| Intelligent UI |          182 |     182 |   174 |  36 |                1 |                1 |     1.26 s | 15.95 s |
| OpenUI Lang    |          164 |     184 |   173 |  38 |                0 |                0 |     1.34 s | 17.23 s |
| A2UI           |          169 |     176 |   166 |  32 |                0 |                0 |     1.30 s | 22.16 s |
| json-render    |          127 |     177 |   134 |  17 |               23 |                6 |     1.31 s | 42.04 s |
| mdocui         |          105 |     119 |   111 |  15 |                0 |                0 |     1.27 s | 19.42 s |

| Everyday tasks | Raw protocol | Browser | Final | 4/4 | Static pass | First text |    P95 |
| -------------- | -----------: | ------: | ----: | --: | ----------: | ---------: | -----: |
| Intelligent UI |           80 |      79 |    79 |  19 |       60/60 |     1.15 s | 2.56 s |
| OpenUI Lang    |           78 |      78 |    77 |  17 |       59/60 |     1.20 s | 4.25 s |
| A2UI           |           80 |      80 |    80 |  20 |       60/60 |     1.21 s | 4.77 s |
| json-render    |           77 |      76 |    75 |  17 |       56/60 |     1.25 s | 6.73 s |
| mdocui         |           79 |      79 |    79 |  19 |       60/60 |     1.23 s | 3.00 s |

1. [Protocol checks](protocol.ts) measure each format's raw parse and schema diagnostics. Markdown-capable formats may produce plain text. Native validators differ. This stage is diagnostic only. Explicit recovery logs cover detected Display repairs, json-render fixes and ID remapping. They do not enumerate all implicit parser fallbacks. Passing with a repair does not prove the repair caused the pass.
2. [Chromium checks](../openui/visual.ts) render each output in both viewports, block nonlocal requests, open panels and sample local buttons. The [everyday probes](../everyday/probes.ts) check tables, chart values and marks, selections, toggles, progress and Continue. Both views must pass. In this run 90 of 1,320 answers failed here.
3. The project assistant reviewed the 1,230 browser survivors using [anonymized evidence](evidence.ts). Review used the task rubrics, automated content and control checks, grouped text comparisons, [coverage cues](../openui/evidence.ts), closer examination of exceptions and sampled screenshots. This was assisted review. It was neither an independent human study nor an exhaustive manual inspection of every pixel. The saved decisions rejected 82 further answers. Local controls do not prove backend behavior.

During review a [readability scan](readability.ts) flagged text nodes of at least seven characters spanning five or more visible fragments at under three characters per fragment. The same scan ran for every browser survivor at both widths. We inspected the 33 flagged answers and counted severe letter-by-letter wrapping as a visible failure. This review aid was added after generation. It does not change the frozen renderer or assign a grade automatically. It affected 23 json-render, seven Intelligent UI and one each for the other three integrations. The shared design system and the layouts chosen by the model can both influence this result. Four also had other omissions.

The original A2UI comparison had omitted identifier restrictions. This run uses new outputs and states those rules explicitly. No prior grades were imported. For mdocui, 63 of the 65 screen browser failures also had malformed-tag diagnostics. For json-render, all 23 explicit repairs included pruning of dangling references. The daily Intelligent UI miss was a malformed poll that displayed as text. Review the corresponding layouts before drawing conclusions from small differences.

## Renderer replay

The original v1.0 table above stays fixed. A separate offline regression run renders the same 1,320 answers with the updated SDK. The [archived decisions](renderer-review.json) cover the 33 layout findings and one malformed poll. Other decisions are reused. The comparison checks that all unaffected result rows, generation times and usage stay unchanged.

| Integration    | Narrow headers fixed | Screen passes | Screen tasks passing 4/4 | Everyday passes |
| -------------- | -------------------: | ------------: | -----------------------: | --------------: |
| Intelligent UI |                    7 |     174 → 181 |                  36 → 43 |         79 → 80 |
| OpenUI Lang    |                    1 |     173 → 174 |                  38 → 38 |         77 → 77 |
| A2UI           |                    1 |     166 → 167 |                  32 → 32 |         80 → 80 |
| json-render    |                   23 |     134 → 153 |                  17 → 26 |         75 → 75 |
| mdocui         |                    1 |     111 → 112 |                  15 → 16 |         79 → 79 |

Inline-size containment on the shared CardHeader removed its text from intrinsic width calculations. In the affected rows, the header measured 48 px including padding. Removing that containment preserved responsive wrapping. All 33 original cases now render normally. The same readability scan found no new flags on 2,462 views across 1,231 browser passes. Cases 246, 479, 978 and 1114 still lack order inputs, an approval action or a scheduling control, or display headcounts as percentages.

The SDK also recovered the complete poll in answer 119 after strict revalidation of its delimited tags. Three screen failures remain for Intelligent UI. Answer 477 compares two fall semesters a year apart. Answer 1101 supplies no filter options or ticket form fields. Answer 1227 supplies date labels without a session-length series. None of those can be reconstructed safely from the response alone. No prompt, action semantics or raw answer changed.

```sh
npm run benchmark:v1:fixed
npm run benchmark:build
npm run benchmark:preview
```

The command prepares original screenshots if absent, runs the new renderer and scans both widths. It also checks header dimensions and the three poll submissions at 320, 390, 768 and 1100 px. Open [the comparison](http://127.0.0.1:4174/v1/renderer/) or `output/renderer-replay/2026-12-21T01-37-23-517Z/rendered/index.html`. The frozen replay loads [three original source files](../archive/v1-original.json.gz) in an isolated temporary checkout after checking their hashes against the v1 manifest. No files in the active SDK are replaced. This post-hoc test measures fixes on known examples, not the success rate on new generations.
