# Benchmark v1.0 protocol

## Sampling

Use two separate tracks. The screen track covers the frozen 46 Generative UI Bench tasks. The everyday track covers the 20 English questions and rubrics in ../everyday/questions.ts. Use the same user message byte for byte for every format, with no provider-specific suffix, examples of test answers or reference UI. Use one constant English system message per format across both tracks. GPT-6 Luna, temperature 0.7, reasoning effort none, 16,384 completion tokens, streaming. Four attempts per task and format. Interleave five formats with a rotating start position. Log starts before sending. No second guesses, retries or model judges.

## Implementations

Use the same public catalog of 70 component roles with shared shadcn/ui views. Require equivalent rendering for two common examples and 70 component examples at 390 and 1100 px before generation. Each format keeps its own parser and rendering runtime. Use identical output-only conditions. No backend calls, question-based reconstruction, new invented values or post-generation prompt edits.

- Intelligent UI uses the published Display prompt builder and tolerant Display parser with its standard catalog. Keep local normalization enabled. Do not pass the optional original user request.
- mdocui uses generatePrompt with the standard registry. Keep native Markdown and the streaming guideline. Replace the hard-coded composition section for unrelated lowercase components with examples from this catalog. Use StreamingParser, its flush behavior, React Renderer with its normal fallback and the same Markdown view.
- json-render uses the benchmark's catalog.prompt rules and examples, the guarded JSONL stream compiler, autoFixSpec with default settings after reference-slot mapping, JSONUIProvider and Renderer. Record lossy fixes separately.
- OpenUI Lang uses its library prompt generator with static reference guidance and the same two examples. Use its permissive native Renderer, without tools or queries.
- A2UI uses the project static v1.0 catalog prompt with UAX #31 ID guidance, the two examples and the official processor and React surface. The adapter can rename invalid, unique IDs and all declared references together before processing. It cannot invent missing nodes, repair duplicate IDs or change visible content. Report this separately from native processing.

Form fields precede buttons in reference-based adapters. Preserve explicit source order in nested formats. Logs include exact prompts, versions, usage and timing. Adapters and budgets differ. This compares runnable integrations, not protocol syntax in isolation.

## Scoring before aggregation

1. Raw protocol diagnostics before repairs. Allow Markdown for formats that support it. Do not use the previous UI-only structure score to gate final grading.
2. Render both widths with external requests blocked. Reject empty or visibly broken views, leaked markup, missing data, horizontal page overflow, broken visible tables/charts and unsuccessful local action probes. Exercise an eligible button on screen tasks and inspect opened panels. Run the dedicated everyday probes for tables, chart values, progress, checklists and exclusive selection.
3. Review visible evidence without format, token count, latency or attempt order. Use all numbered screen requirements or the everyday rubric. Check plausible content, critical data and requested controls. Accept equivalent implementations, including Markdown where appropriate. Presence checks assist review, never sufficient alone. Use both viewports and check screenshots when needed. Grades and reasons are archived. No external or paid reviewer.

An attempt passes only if the request completed, both browser checks pass and the visible task is fulfilled. Score all attempts, including failures. Stability counts tasks passing four out of four. Include every available input and output in tokens per success. Report missing usage and timing counts explicitly. Measure system text with o200k_base. Cached tokens are part of input. First text and total time are measured from request start, excluding queueing and rendering. Report nearest-rank P95. Do not merge the two tracks into a single ranking. These tasks have informed development and the review is internal.
