# Intelligent UI

**Stream model responses into your own React components.** A user can move a slider, explore a chart or submit a form while the answer is still arriving.

[Live Playground](https://peter-up.github.io/intelligent-ui/) · [Chat demo](https://peter-up.github.io/intelligent-ui/#/chat) · [v0.1.0 preview](https://github.com/peter-up/intelligent-ui/releases/tag/v0.1.0) · [React quick start](#react-quick-start) · [Custom components](#custom-components) · [Benchmarks](#benchmarks) · [简体中文](README.zh-CN.md)

Inspired by [How we built Intelligent UI at OpenAI](https://openai.com/index/how-we-built-intelligent-ui/). This is an independent TypeScript implementation for React, with a compiler, an isolated client runtime and a replaceable UI adapter. It has no affiliation with OpenAI.

**[Default prompt · GPT-6 Luna](#benchmarks)** · 177/184 screen answers passed (96.20%) · 80/80 everyday answers passed (100%) · [Results and raw data](benchmarks/v1/default.md)

![Playground with editable JSX-like tags on the left and a working React portfolio chart on the right](docs/assets/playground.png)

## Playground

Use Node 24, npm and Git. From the repository root, run

```sh
npm ci
npm run build:web
npm run preview:web
```

Open the [local Playground](http://127.0.0.1:4173/). No API key is required.

- Change `balance={24860}` and the chart updates as you type. Click **Replay stream** to watch it arrive in chunks.
- Open [Custom shipment](https://peter-up.github.io/intelligent-ui/#/playground/shipment). Switch **Default → Custom** to render the exact same response with another React view.
- Try [Repair a response](https://peter-up.github.io/intelligent-ui/#/playground/recovery). Compare the repair log with **Strict validation**, or explore the 70 standard components in the example picker.

## Chat demo

In the [chat demo](https://peter-up.github.io/intelligent-ui/#/chat), drag the coffee cart slider from 80 to 120 cups. At `$5` per cup, `$2` per serving and `$120` in fixed costs, daily profit changes from `$120` to `$240`. Ask “What’s my break-even point?” to see a follow-up using the current quantity. Select **Open in Playground** to edit the response source.

![Chat demo showing a live coffee sales slider, revenue, cost and profit with follow-up prompts](docs/assets/chat-demo.png)

The GitHub Pages build uses local sample replies, browser-side streaming and real React controls. It makes no model requests. To try a live provider, run `npm run dev` and open the [local chat server](http://127.0.0.1:5173/). Configure the server from [.env.example](.env.example). Live calls can incur charges. The local chat shell uses Chinese. SDK prompts, examples, diagnostics and default control labels use English. Model answers follow the user’s language.

## React quick start

[Download the v0.1.0 preview tarball](https://github.com/peter-up/intelligent-ui/releases/download/v0.1.0/intelligent-ui-react-0.1.0.tgz) or build it locally with `npm run pack:sdk`. Place `intelligent-ui-react-0.1.0.tgz` in your React 19 app and install it with Zod 4.

```sh
npm install ./intelligent-ui-react-0.1.0.tgz zod
```

```tsx
import { Display } from "@intelligent-ui/react/display"
import "@intelligent-ui/react/styles.css"

export function Message({ text, streaming = false }: {
  text: string
  streaming?: boolean
}) {
  return <Display source={text} streaming={streaming} />
}
```

Pass the accumulated response to `text` as it streams. A model can mix Markdown and static tags in the same message. Pass the current question as `<Display source={text} request={question} />` to [recover checklist controls, poll options and missing chart series](docs/integration.md#recovery-with-the-current-question). Markdown uses react-markdown, GFM and KaTeX.

```mdx
**Weekly update**

<Card>
  <CardHeader title="128 orders shipped" />
  <Badge text="On schedule" />
</Card>
```

| Mode | Use it for | Execution |
| --- | --- | --- |
| **Display** | Reports, cards, charts and host actions | Incremental literal parsing. No compiler, worker or QuickJS required. |
| **Interactive** | Calculators, filters and stateful follow-ups | The Node compiler streams updates to a QuickJS worker. React applies the resulting changes. |

The [integration guide](docs/integration.md) covers the Node API, `promptFor`, `useUIStream`, event handling and component allowlists. The [coffee planner](apps/demo/examples/embed.tsx) shows a complete interactive integration.

## Display presets

Use a smaller catalog when plain Markdown can handle most of the response. The [Basic prompt](prompts/generated-display-basic.txt) exposes 8 tags for cards, actions, progress and expandable details. [Enhanced](prompts/generated-display-enhanced.txt) adds 8 tags for images, charts, radio choices and checklists. [Standard](prompts/generated-display.txt) keeps all 70. The three system messages use 158, 273 and 1,059 tokens respectively with `o200k_base`.

Use `promptFor(displayPresets.basic)` on the server and `<Display {...displayPresets.basic} source={text} />` in React. Import `displayPresets` from `@intelligent-ui/react/protocol`. See [examples and catalog selection](docs/integration.md#display-presets). The benchmark tables below use Standard.

## Shorter component output

The 70 standard components support a shared child contract. A model can use nested components or a short form that expands into the same typed tree. The same rules drive prompts, validation, normalization and React views. Try the [short form](https://peter-up.github.io/intelligent-ui/#/playground/shorthand) and [composed form](https://peter-up.github.io/intelligent-ui/#/playground/composed) in the Playground.

```mdx
<Form name="report" submit="Send report">
  <Input name="email" type="email" label="Email"/>
  <Select name="frequency" label="Frequency" options={["Daily","Weekly"]}/>
</Form>
```

The shorthand expands to two labeled controls and a submit group. The host controls their appearance and handles submission. See [declaring child slots and shorthand](docs/child-contracts.md) to use the same mechanism with your own components.

In a [paired offline comparison](benchmarks/SHORTHAND.md), 334 of 367 eligible answers were shorter. Encoding the same trees used **11.9% fewer output tokens** in aggregate. Both encodings were minified and parsed back to identical trees. This measures syntax capacity. No new model latency, generation success or billing was measured.

## Custom components

The model emits a tag like `<Shipment city="Brooklyn" status="In transit" />`. Your app owns the React implementation. Register it once at module scope.

```tsx
import { z } from "zod"
import { defineComponent, Display } from "@intelligent-ui/react/display"

defineComponent({
  name: "Shipment",
  description: "Show a package destination and delivery status",
  display: true,
  props: z.object({ city: z.string(), status: z.string() }),
  example: '<Shipment city="Brooklyn" status="In transit" />',
  render: ({ props }) => <strong>{props.city} · {props.status}</strong>,
})

export function Tracking() {
  return <Display source={'<Shipment city="Brooklyn" status="In transit" />'} />
}
```

Use `UIProvider` to override one view or `@intelligent-ui/react/headless-react` to supply your entire design system. For server-generated prompts, [share the contract](docs/integration.md#extending-the-catalog) across processes and bind the view in React. The SDK ships with a shadcn/ui adapter and compiled CSS. [See the chart and shipment views](apps/web/src/portfolio.tsx).

## Benchmarks

### Latest Intelligent UI run

GPT-6 Luna answered 66 English questions four times each using the [default Display prompt](prompts/generated-display.txt), 70 components and the current renderer. All 264 requests completed without retries. We checked each answer at 390 and 1,100 px and reviewed the visible content and controls against the task requirements.

| Track | Task pass | All 4 | System | Input | Output | Total | Tokens / pass | Mean | P95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Screen tasks | **177/184 (96.20%)** | 41/46 | 1,059 | 1,164 | 851 | 2,015 | 2,095 | 5.96 s | 13.15 s |
| Everyday display | **80/80 (100%)** | 20/20 | 1,059 | 1,100 | 54 | 1,154 | 1,154 | 1.24 s | 1.70 s |

All 4 counts questions that passed every time. Input includes system and cached tokens. Compared with the previous generation batch, one fewer screen answer and three more everyday answers passed. These tasks have informed development. This internal evaluation uses automated checks and assistant review.

Run `npm run benchmark:default` to replay these answers offline. [Seven failures and methodology](benchmarks/v1/default.md) · [Per-question results](benchmarks/v1/default-questions.csv) · [Metrics CSV](benchmarks/v1/default-summary.csv) · [Raw data](benchmarks/archive/display-default.json.gz)

### Five-framework comparison

The tables below preserve the original five-framework run. The latest batch tested Intelligent UI alone. The [renderer replay](benchmarks/v1/prompt-types.md#renderer-replay) and [optional typed prompt](benchmarks/v1/prompt-types.md) are separate experiments.

**Release candidate results** come from 1,320 fresh GPT-6 Luna responses. All calls completed and returned usage. Each framework received the same English questions, four attempts per task. We froze all five prompts, the updated renderer, 70 components and the original sampling plan. Each integration uses its own protocol and React rendering path with shared shadcn/ui views. Each renderer received only the output. We checked every answer at 1,100 and 390 px.

**[mdocUI 0.13.0 replay](benchmarks/v1/mdocui.md)** · On the same replies, browser checks rose from 118/184 to 184/184. With `voidTags` and task review, screen passes rose from 112/184 to **182/184 (98.91%)** and everyday passes stayed at **80/80**. The tables retain the frozen 0.9.2 results.

### Screen tasks · 46 Generative UI Bench briefs, 920 requests

| Framework | Task pass | All 4 | System | Input | Output | Total | Tokens / pass | Mean | P95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Intelligent UI** | 178/184 (96.74%) | 42/46 | 1,059 | 1,164 | 836 | 2,000 | 2,067 | 5.29 s | 11.86 s |
| OpenUI Lang | 168/184 (91.30%) | 36/46 | 3,380 | 3,485 | 922 | 4,407 | 4,827 | 6.36 s | 14.27 s |
| A2UI | 160/184 (86.96%) | 32/46 | 3,228 | 3,333 | 1,124 | 4,457 | 5,125 | 7.68 s | 17.15 s |
| json-render | 158/184 (85.87%) | 26/46 | 8,212 | 8,317 | 2,878 | 11,195 | 13,038 | 15.12 s | 33.05 s |
| mdocui 0.9.2 | 112/184 (60.87%) | 17/46 | 4,390 | 4,495 | 1,037 | 5,532 | 9,088 | 6.92 s | 15.31 s |

Intelligent UI passed 178 attempts and all four tries on 42 tasks. It used 54.6% fewer total tokens per request than OpenUI Lang on this run.

### Everyday display · 20 questions, 400 requests

| Framework | Task pass | All 4 | System | Input | Output | Total | Tokens / pass | Mean | P95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Intelligent UI** | 77/80 (96.25%) | 18/20 | 1,059 | 1,100 | 53 | 1,153 | 1,198 | 1.11 s | 1.48 s |
| OpenUI Lang | 80/80 (100.00%) | 20/20 | 3,380 | 3,421 | 106 | 3,527 | 3,527 | 1.46 s | 1.97 s |
| A2UI | 80/80 (100.00%) | 20/20 | 3,228 | 3,269 | 209 | 3,478 | 3,478 | 2.01 s | 2.81 s |
| json-render | 79/80 (98.75%) | 19/20 | 8,212 | 8,253 | 316 | 8,569 | 8,677 | 2.42 s | 3.59 s |
| mdocui 0.9.2 | 80/80 (100.00%) | 20/20 | 4,390 | 4,431 | 64 | 4,495 | 4,495 | 1.16 s | 1.45 s |

OpenUI Lang, A2UI and mdocui each passed 80/80. Intelligent UI passed all 60 static answers, averaging 46.75 output tokens. It passed 17/20 requests for widgets. Two bar charts omitted the brackets around their value arrays. One checklist rendered as disabled Markdown checkboxes.

**Reading the tables** A pass requires both browser checks and visible task completion. All 4 counts tasks passing every time. Input includes the system and cached tokens. Tokens per pass include failed attempts. Times cover generation. Values are rounded independently. The tasks have informed development. The project assistant used automated checks, anonymized evidence and sampled screenshots. There was no independent human panel or verification of backend actions.

[Methods and limitations](benchmarks/v1/README.md) · [Inspect answers and prompts](http://127.0.0.1:4174/v1/) · [Fresh archive](benchmarks/archive/v1-release.json.gz) · [Reproduce](REPRODUCE.md)

### Comparing runs

Intelligent UI originally passed 174/184 screen attempts and 79/80 everyday attempts. Replaying those same answers after renderer fixes produced 181/184 and 80/80. Fresh calls with the updated renderer produced 178/184 and 77/80. Both generation runs used the same 1,059-token system prompt. Sampling variability also affects the results. [Compare all three columns](benchmarks/v1/README.md#renderer-replay).

The following historical studies are separate from the v1.0 results.

### SDK configuration and historical replays

Display follows **Markdown First, Components When Needed**. It uses Markdown for text, headings, lists and simple tables. Charts, polls, checklists and forms can use components. Call `promptFor({ mode: "display" })` for the 70 standard tags. The model can answer in plain Markdown or insert a live JSX block between paragraphs. The current renderer accepts both composed and short forms. Set `displayTemplate: "preferred"` for the single-recommendation template from study C, or `displayTemplate: "compatibility"` for the lowercase catalog. Supplying legacy `displayActions` without a component list selects that compatibility path. Interactive mode shares the type descriptions.

```ts
import { standardNames } from "@intelligent-ui/react/protocol"
import { promptFor } from "@intelligent-ui/react/server"

const system = promptFor({ mode: "display", components: standardNames })
```

We replayed the [same 368 saved GPT-6 Luna responses](benchmarks/SDK.md) on desktop and mobile after fixing nested headers, chart series, select options and variant handling. Task passes rose from **300 to 350**. The current chart checks caught two earlier false positives with extra values in a forecast.

| Original prompt | Original task pass | After fixes | All four attempts passed |
| --- | ---: | ---: | ---: |
| SDK Minimal | 177/184 | **181/184 (98.4%)** | 41 → 44 of 46 |
| SDK Compact | 123/184 | **169/184 (91.8%)** | 22 → 39 of 46 |

These are replay results on the development set. Original system prompts used 1,008 and 524 tokens. The mixed-syntax prompts used 1,067 and 644 tokens for all 70 components. See the live results below. [Compare individual screens](http://127.0.0.1:4174/?study=sdk#display-fixes) or run `npm run benchmark:sdk:fixed` without a key.

### Live shorthand results

In [368 fresh English requests](benchmarks/SDK-SHORTHAND.md), 90.8% of Minimal answers and 89.1% of Compact answers contained at least one valid shorthand component. Mean output fell 10.9% and 28.5% respectively. Task passes also fell to **135/184 (73.4%)** and **106/184 (57.6%)**. Duplicate submit controls were a frequent failure. The [local comparison](http://127.0.0.1:4174/?study=sdk-v2) shows each response, adoption and the previous baseline.

### Earlier two-prompt study

The [release prompt](benchmarks/everyday/first.txt) used **1,059 system tokens**. We compared it with the [previous mixed prompt](benchmarks/everyday/previous.txt) on 20 new English questions, four attempts each. Both passed 60/60 static requests. Markdown First averaged 44.93 output tokens on that subset, down from 46.07. On the same archived responses, two [Display syntax repairs](docs/normalizer.md#display-tag-recovery) raised Markdown First from 75/80 to **79/80 (98.75%)**, with 19/20 tasks passing on all four attempts. The previous prompt retained 80/80. One poll still used independent follow-up buttons. No new generations were used for this replay. [See results and limitations](benchmarks/everyday/README.md) · [Inspect both versions](http://127.0.0.1:4174/everyday.html). Run `npm run benchmark:legacy:everyday` for this separate offline replay.

### Earlier Markdown and UI comparison

The initial mixed prompt kept A’s component signatures, nesting rules and example and used 1,068 system tokens. The original mixed prompt passed 176/184 screen tasks. The renderer replay recovered two standups, for **178/184 (96.7%)** against **181/184 (98.4%)** for archived A. In a separate chat test, 50/60 answers matched the target format and 44/60 also passed the usability checks. Replaying those answers with the original questions and updated renderer improved usability from **46/60 to 60/60**. [Methods, usage and latency](benchmarks/MIXED.md) · [Inspect the comparison](http://127.0.0.1:4174/?study=mixed) · [Try Markdown + UI](https://peter-up.github.io/intelligent-ui/#/playground/mixed).

### One recommendation per component

Study C used 1,062 tokens and one recommended spelling per component. In the [frozen-renderer experiment](benchmarks/ABC.md), C passed 166/184 with 716 mean output tokens. A passed 181/184 with 882 tokens. B passed 135/184 with 786 tokens. Only C was newly generated. [Inspect A/B/C](http://127.0.0.1:4174/?study=abc).

### How much prompt detail helps?

In a separate [English prompt study](benchmarks/PROMPTS.md), we generated 920 new answers using Intelligent UI Display alone. Full passed 175/184 attempts with 2,605 system tokens. Removing descriptions and examples reduced the system prompt to 1,199 tokens. That configuration passed 167/184 and averaged 35.9% fewer total tokens. Sending only the catalog names with brief SDK instructions passed 18/184. [Inspect all five prompts](http://127.0.0.1:4174/?study=prompts).

[Replaying the 920 saved answers with updated label rendering and recovery rules](benchmarks/PROMPTS.md#renderer-update-on-the-same-answers) recovered 30 tasks, including eight Full responses. These scores use the original prompts. Run `npm run benchmark:prompts:fixed` to verify the changes offline.

### Reproduce the results

```sh
npx playwright-core install chromium
npm run benchmark
npm run benchmark:preview
```

After `npm ci`, these commands replay 1,320 answers and 2,640 screenshots without a key. Use `npm run benchmark:ui` or `npm run benchmark:everyday` for one track. Open the [standalone explorer](http://127.0.0.1:4174/v1/) for individual prompts, API usage, outputs and previews. [Reproduction guide](REPRODUCE.md) · [Archived inputs](benchmarks/archive) · [Scoring code](benchmarks/openui)

## Project guide

[React SDK](packages/react) · [Static demos](apps/web) · [Local chat](apps/demo) · [Benchmark suite](benchmarks) · [Research notes](RESEARCH.md)

Run `npm run verify` for the application and SDK tests, or `npm run release:check` to add release checks. [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Release checklist](docs/release.md) · [MIT](LICENSE) · [Third-party notices](NOTICE.md)
