# Integrating a streaming answer

The smallest working example is [examples/embed.tsx](../apps/demo/examples/embed.tsx). Run `npm run dev` and visit [the coffee planner](http://127.0.0.1:5173/examples/embed.html). The page uses the same worker as the chat demo and has no dependency on chat storage or model credentials.

![An embedded coffee planner showing a slider, live totals and a bar chart](assets/embed.png)

## Entry points

The SDK ships as ESM with declarations, compiled CSS and independent worker bundles containing QuickJS WASM. Use React 19, React DOM 19 and Zod 4. Follow the [local tarball installation](../packages/react/README.md) for the v0.1.0 preview. Keep server imports in Node. Use a bundler with module-worker support for interactive sessions. The consumer test exercises Vite development and production.

| Entry | Purpose |
| --- | --- |
| `@intelligent-ui/react/compiler` | Compile a complete document with `compile` or append chunks with `Compiler.push`. |
| `@intelligent-ui/react/server` | Create a Fetch response, iterate SSE strings or prepare a model stream on Node. |
| `@intelligent-ui/react/protocol` | Define contracts, inspect the standard catalog, decode messages and apply updates. |
| `@intelligent-ui/react/runtime` | Parse display input and manage UI sessions without React. |
| `@intelligent-ui/react/headless-react` | Bind your own views with no default component library. |
| `@intelligent-ui/react/shadcn` | Access standard views and the host action provider. |
| `@intelligent-ui/react/display` | Render a source string directly in React. The standalone entry excludes the compiler, workers and QuickJS. |
| `@intelligent-ui/react` | Start a streaming session with `useUIStream` and display a frame with `Renderer`. |
| `@intelligent-ui/react/styles.css` | Load scoped renderer styles. Override `--iui-accent`, `--iui-surface`, `--iui-muted` and `--iui-border` on a parent. |
| `@intelligent-ui/react/components` | Define a component or inspect its contract and example. |

## Display mode

Use the [standalone sales report](../apps/demo/examples/display.tsx) for an existing string. The [running example](http://127.0.0.1:5173/examples/display.html) requires no model or application API. Use `streaming={true}` while appending to the source, then pass `false` to validate the final result.

```tsx
import { Display } from "@intelligent-ui/react/display"
import "@intelligent-ui/react/styles.css"

export function Report({ openOrder }: { openOrder: (id: string) => void }) {
  return (
    <Display
      source={'<card title="Order 42"><stat label="Total" value="$22"/><button action="details" value="42">View details</button></card>'}
      actions={{ details: openOrder }}
      fallback={<p>Report unavailable.</p>}
    />
  )
}
```

The application supplies trusted callbacks. A button passes its literal value as a string. If the value is missing it uses the label or text. Unregistered actions stay disabled. Validate each value and authorize sensitive operations in the host. For passive reports, omit `actions` and use `buildDisplayPrompt({})` on the server. The demo defaults to `suggest` and `copy` when the action descriptions are omitted.

Each public component must opt in with `display: true`. Use Markdown and static tags with quoted strings or JSON literals in braces. Display rejects executable expressions, event handlers and bindings. Standard controls can keep local state and notify the host. See the [display prompt](../prompts/generated-display.txt) and [report source](../apps/demo/src/examples/summary.dil).

Button text takes precedence over `label`, followed by a string or numeric `value`. Only public text belongs in `value` when the title is missing. Use an explicit title and a validated `params` object for structured action data. Unnamed display actions are disabled. For `stat` and `metric` values, use `unit="¥"` to prefix a currency symbol or `unit=" kg"` for a spaced suffix. Already formatted values such as `value="¥310"` need no unit.

### Recovery with the current question

Supply the original user turn to opt in. Display uses this text locally once the response finishes. The demo already passes the current question. The model sees no extra message.

```tsx
<Display
  source={answer}
  request={question}
  streaming={busy}
  onRepairs={recordRepairs}
  onDiagnostics={reportErrors}
/>
```

The same `request` option works with `useUIStream`, `createUISession`, `DisplayParser` and `parseDisplayWithDiagnostics`. Omit it to keep ordinary Markdown static. Strict parsing skips contextual recovery. Only supply the current user text. Do not include earlier turns, hidden instructions or credentials.

- A request for a checklist can turn a plain GFM task list into `CheckBoxGroup` and `CheckBoxItem` nodes. A single-choice poll can use a simple bulleted list when the choices appear in the request. Existing UI, code samples and ambiguous lists stay untouched. These controls are local and never submit a vote on their own.
- A solitary chart missing its entire series can reuse explicit pairs such as `Jan 12, Feb 18` from a chart request. Labels must match in order. An ambiguous, partial or conflicting dataset yields a diagnostic. Existing series keep their supplied values.
- The recovered nodes have to pass the component allowlist and schema checks. Custom adapters receive the standard nodes. Look for `request-options` and `request-series` in the repair log. These are conservative heuristics for common English and Chinese requests. Use explicit components for workflows that require a particular action or dataset.

Markdown uses react-markdown with GFM, remark-math and rehype-katex. KaTeX produces native MathML with trusted commands disabled. Use `\(…\)` inline or `\[…\]` for display equations. Double-dollar blocks also work. Single dollars stay literal for prices. Inline code and fenced source examples remain code.

### Streaming a display response

Pin the mode in the model request, the server response and the client session. The server passes raw source over SSE. There is no generated program or state snapshot. Existing conversation history can still be supplied.

```ts
import { createUIResponse, prepareGeneration, type ModelConfig } from "@intelligent-ui/react/server"

export function report(config: ModelConfig, question: string, signal: AbortSignal) {
  const mode = "display"
  const { chunks } = prepareGeneration(
    { ...config, mode, displayActions: { details: "Open the order identified by value" } },
    question, [], [], signal,
  )
  return createUIResponse(chunks, { mode, signal })
}
```

```tsx
import { Renderer, useUIStream } from "@intelligent-ui/react"
import "@intelligent-ui/react/styles.css"

export function StreamedReport({ id, openOrder }: { id: string, openOrder: (id: string) => void }) {
  const ui = useUIStream(id, {
    mode: "display",
    connect: signal => fetch("/report", { signal }),
  })
  if (ui.error) return <p role="alert">{ui.error}</p>
  if (!ui.frame) return <p>Loading…</p>
  return <Renderer tree={ui.frame.tree} send={ui.send} actions={{ details: openOrder }} />
}
```

The demo accepts `mode` on `POST /api/conversation`. Choose `display` or `interactive` per turn. An explicit display session ignores executable metadata. The default for ordinary requests is `interactive`, preserving existing clients.

## Display presets

The three presets use the same Display parser and shadcn/ui adapter. Choose one per response and share it between prompt generation, the streaming transport and the view. Markdown handles prose, headings, lists and simple tables in every preset.

| Preset | Included tags | Default system tokens |
| --- | --- | ---: |
| [Basic](../prompts/generated-display-basic.txt) | Card, CardHeader, TextContent, Button, Buttons, Progress, Accordion, AccordionItem | 158 |
| [Enhanced](../prompts/generated-display-enhanced.txt) | Basic plus Image, BarChart, LineChart, Series, RadioGroup, RadioItem, CheckBoxGroup and CheckBoxItem | 273 |
| [Standard](../prompts/generated-display.txt) | All 70 standard tags | 1,059 |

The totals use `o200k_base` on the generated system text. They exclude user input, history and tool specifications. The presets reduce the component vocabulary and enforce an allowlist. They share the same SDK bundle. Interactive remains a separate execution mode.

```ts
// Node
import { displayPresets, promptFor, createUIResponse } from "@intelligent-ui/react/server"

const preset = displayPresets.basic
const system = promptFor(preset)
// After you pass system to your model, stream its text chunks.
const response = createUIResponse(chunks, preset)
```

```tsx
// React
import { Display, displayPresets, ShadcnProvider } from "@intelligent-ui/react/display"
import "@intelligent-ui/react/styles.css"

export function Answer({ text, streaming }: { text: string, streaming: boolean }) {
  return (
    <ShadcnProvider onAction={event => console.log(event.name, event.value)}>
      <Display {...displayPresets.basic} source={text} streaming={streaming} />
    </ShadcnProvider>
  )
}
```

Set `components` to a new array when adding a registered custom Display component, for example `{ ...preset, components: [...preset.components, "Shipment"] }`. Use that same configuration on both sides. Keep child tags such as Series alongside their parent charts. Handle button actions in the host. The presets never execute model-provided code.

The two small presets use a concise prompt generated from `defineComponent` fields and child rules. Detailed verbosity requests the longer component descriptions. `displayPresets.standard` pins the standard catalog, while the existing `promptFor({ mode: "display" })` can also include locally registered Display extensions.

## Choosing components and validating actions

Use `defineComponent` from `@intelligent-ui/react/protocol` for a shared definition. The React entry also accepts a `render` view. Only public components with `display: true` can appear in display content. Set `displayDescription` when the interactive description mentions clicks or callbacks. The optional `components` list narrows the public catalog for either mode. An empty list allows Markdown alone. Each response owns its list. The session intersects the host list with the server list and enforces it while parsing or validating a worker frame, including frames produced by events.

Put the contract in a shared module. Use synchronous Zod schemas with JSON-compatible inputs. The contract contains a description and schema, and each client binds its own function.

```ts
// report-policy.ts
import { z } from "zod"
import { defineAction } from "@intelligent-ui/react/display"

export const order = defineAction(
  "Open the specified order",
  z.strictObject({ id: z.number().int().positive() }),
)

export const policy = {
  mode: "display",
  components: ["card", "stat", "button"],
  verbosity: "detailed",
  displayActions: { order },
} as const
```

```ts
// Server
import { prepareGeneration, createUIResponse, promptFor, type ModelConfig } from "@intelligent-ui/react/server"
import { policy } from "./report-policy"

export const system = promptFor(policy)
export function serve(config: ModelConfig, question: string, signal: AbortSignal) {
  const { chunks } = prepareGeneration({ ...config, ...policy }, question, [], [], signal)
  return createUIResponse(chunks, { mode: policy.mode, components: policy.components, signal })
}
```

```tsx
// React
import { Display } from "@intelligent-ui/react/display"
import "@intelligent-ui/react/styles.css"
import { order, policy } from "./report-policy"

export function Receipt({ open }: { open: (id: number) => void }) {
  const source = '<card><stat label="Total" value="$22"/><button action="order" params={{"id":42}}>Open order</button></card>'
  return <Display
    components={policy.components}
    source={source}
    actions={{ order: order.handle(({ id }) => open(id)) }}
  />
}
```

String actions use `value`. Structured actions use `params`. A button containing both is invalid. A missing handler or an invalid payload disables the button. A plain callback accepts only strings. The action list in the prompt guides the model and the React `actions` map determines which operations are actually available. Always authorize the requested resource in the host. For a streamed receipt, pass `components` to `useUIStream` and pass the same `actions` map to `Renderer`.

For the compatibility catalog, `verbosity: "minimal"` groups equivalent signatures and keeps required fields, selected optional props and the rules for the current mode. Use `minimalProps` on a component to choose optional fields. Hidden fields remain hidden. The display template retains allowed actions and their payload constraints. Interactive mode keeps its state injection strategy. This setting changes model instructions only.

In that catalog, `verbosity: "compact"` lists tags by category. `"detailed"` adds descriptions and field signatures, with events and bindings only for interactive mode. Defaults are compact for display and detailed for interactive. A filtered catalog omits examples that might introduce unrelated tags. The existing `buildPrompt` and `buildDisplayPrompt` functions remain available.

### Mixed Markdown and components

Display uses **Markdown First, Components When Needed**. The default prompt favors Markdown for headings, text, lists and simple tables. Charts and interactive controls can use the same component catalog. Call `promptFor({ mode: "display" })` for the 70 standard tags. The model can answer in plain Markdown or insert a live JSX block between paragraphs. The current renderer accepts both composed and short forms. Set `displayTemplate: "preferred"` for the single-recommendation template from study C, or `displayTemplate: "compatibility"` for the lowercase catalog. Supplying legacy `displayActions` without a component list selects that compatibility path. Interactive mode is unchanged.

```mdx
## Sales

We sold **157 cups** in three days.

<Card>
  <CardHeader title="Daily volume" subtitle="Cups sold"/>
  <BarChart labels={["Mon","Tue","Wed"]} series={{"Cups":[40,55,62]}}/>
</Card>

- Oolong led with **81 cups**.
- Jasmine accounted for *76 cups*.
```

Keep paragraphs and complete Markdown blocks outside the UI tags. Separate the blocks with blank lines. Top-level Markdown uses GFM, including headings, lists, quotes and tables. HTTPS links remain clickable. Images in Markdown show their alt text. Backticks and fenced code preserve examples as text. A raw HTML tag in Display source can be interpreted as an unsupported component, and raw HTML is skipped within the Markdown renderer. Use `TextContent` or `MarkDownRenderer` for Markdown inside cards. Custom controls and labels consume their own props.

[Try the example](http://127.0.0.1:4173/#/playground/mixed).

### Child contracts and shorthand

The [child contract guide](child-contracts.md) covers named slots, data collections, form fields, text and table shorthand, and host overrides. Declared short forms are part of the input grammar and work in strict mode. Include all generated tags in the allowlist.

### Headers and field structure

For a title and a subtitle, use `<CardHeader title="Revenue" subtitle="Last quarter"/>`. The default adapter preserves nested children such as `Heading`, `TextContent` and `Badge`. An identical nested heading or subtitle is only displayed once. The underlying nodes remain available to custom views. The upstream benchmark still grades strict structures against its original schema.

Place one input inside each `FormControl`. Keep `SelectItem` nodes inside the corresponding `Select` and `Series` nodes inside charts. Supply an explicit `type="action"` for a `Col` containing per-row actions. The SDK cannot infer authority to issue a retry, fulfillment or purchase from a cell label.

### Escaped text in labels

The shadcn/ui adapter decodes common character references in human-readable labels and table cells in one pass. For example, `A &amp; B` displays as `A & B`. React receives a string, so encoded markup stays text. Markdown uses its own parser. Code samples, identifiers, option values, action payloads and resource URLs retain their original data. The underlying node tree and custom view props stay untouched. Use `<ShadcnProvider labelEncoding="literal">` when examples must show entity spellings verbatim.

## Incremental input and local recovery

For a string that grows over time, keep `<Display source={text} streaming={busy} />` mounted. When the new string extends the last one, the parser consumes only the suffix. Replacing the prefix or changing the component policy starts a fresh parse. When the host already receives deltas, it can skip the cumulative string entirely.

```ts
import { DisplayParser } from "@intelligent-ui/react/display"

const parser = new DisplayParser({ components: ["card", "stat"] })
parser.write('<card><stat value={12}/><sta')
const partial = parser.snapshot()
parser.write('t value={23}/></card>')
const finalTree = parser.finish()
const issues = parser.diagnostics
```

Treat snapshots as immutable. Closed subtrees retain identity across snapshots. Unfinished opening tags and suspended React views have loading placeholders. Invalid components get a local fallback. On completion, unclosed containers are recovered and incomplete buttons stay inert. Display rejects script directives and enforces size limits. Use `<Display onDiagnostics={...} />` or `ui.diagnostics` to inspect local recovery. Use `parseDisplay(source)` for strict authoring checks or set `strict: true` on the parser. React boundaries cover client rendering errors, not asynchronous host actions or server-side rendering errors.

## Sharing frames and patches

`useUIStream` exposes `onUpdate` in both modes. Each answer has a separate sequence. To checkpoint the result, save `encodeUI(ui.frame)` when a frame exists. Save the following updates with `onUpdate: update => save(encodeUI(update))`. Begin replay from that checkpoint or from revision zero when keeping the entire sequence.

```ts
import { decodeUI, applyUpdate, type Frame } from "@intelligent-ui/react/protocol"

export function replay(records: string[]) {
  let frame: Frame | undefined
  for (const record of records) {
    const packet = decodeUI(record)
    frame = packet.kind === "frame" ? packet.data : applyUpdate(frame, packet.data)
  }
  return frame
}
```

The version 1 record stores a frame or a patch. `append` adds children, `set` replaces a node, `props` updates props and event tokens, and `order` rearranges or removes children. Missing revisions require a fresh checkpoint. These records contain data and opaque event identifiers. Replaying a frame does not recreate a QuickJS session or authorize a callback. Keep records in trusted storage, attach host policy at render time and protect user state.


## Interactive server

Return a standard Fetch response from a Node route. Supply an iterable or async iterable of decoded DIL strings. When using an LLM, pass the content deltas only. The helper does the DIL compilation and SSE framing.

```ts
import { createUIResponse } from "@intelligent-ui/react/server"

export function GET(request: Request) {
  return createUIResponse(
    [
      "{@body const [n,setN]=DIL.useState(1)}",
      "<button onClick={()=>setN(n+1)}>Count {n}</button>",
    ],
    { signal: request.signal },
  )
}
```

Use `compileStream(chunks, options)` and `streamHeaders` if your server writes to a Node response. Each iterable owns one compiler. Pass the abort signal to the original producer too. By default, the compiler coalesces deltas over 55 ms and always publishes a final program. The optional `modelRequest` field exposes the model input for debugging. Omit it when the client should not see those messages.

## Interactive client

```tsx
import { Renderer, useUIStream } from "@intelligent-ui/react"
import "@intelligent-ui/react/styles.css"

export function Answer({ id }: { id: string }) {
  const ui = useUIStream(id, {
    connect: signal => fetch("/answer", { signal }),
    onState: state => console.log(Object.keys(state)),
  })
  if (ui.error) return <p role="alert">{ui.error}</p>
  if (!ui.frame) return <p>Loading…</p>
  return <Renderer tree={ui.frame.tree} send={ui.send} />
}
```

Choose a stable ID per answer. Changing it disposes the old worker and starts a new connection. `ui.stop()` stops generation and keeps the last committed controls interactive. Unmounting disposes the session. The consumer owns retries, storage, and any permission prompts.

`initialState` restores JSON state on the first install. `onFinish` runs once after generation ends and outstanding renders settle. `onCopyRequest` is opt-in. Without an application callback, a model request cannot write the clipboard. The demo shows its policy in [useAnswer](../apps/demo/src/app/useAnswer.ts).

## Normalization

Declare optional `normalize` rules on a shared component. Valid inputs pass through unchanged. Only failing fields or invalid single-input slots are eligible for repair. A candidate is committed only after it validates. Specify conversions in the field schema. Built-in components no longer convert numeric strings automatically. Read `parseDisplayWithDiagnostics(source)` from `@intelligent-ui/react/runtime` for the resulting tree, successful `repairs` and separate parser `diagnostics`. The React display entry supports `onRepairs`. Session results expose the current frame’s `repairs`. Each repair records a rule code, component, field, path and before/after summaries. Display repairs also include the opening tag's line and column. See [the rule reference](normalizer.md) and [regression cases](../tests/normalizer.test.tsx).

## Extending the catalog

For a shared tag, add its contract to [custom.ts](../packages/react/src/protocol/catalog/custom.ts). The server, host and worker each load a copy.

```ts
export const counter = defineComponent({
  name: "counter-chip",
  description: "A compact increment button",
  props: z.object({ count: z.number().int() }),
  events: { onAdd: z.number().int().positive() },
  example: `{@body const [n,setN]=DIL.useState(0)}
<counter-chip count={n} onAdd={step=>setN(n+step)}/>`,
})
```

Bind a typed React view in [custom.tsx](../packages/react/src/components/custom.tsx).

```tsx
registerView(contracts.counter, ({ props, emit }) => (
  <button onClick={() => emit("onAdd", 1)}>Count {props.count}</button>
))
```

Run `npm run generate` and restart the server. Client-only registration can also use `defineComponent({ ...config, render })`. A browser registration does not change a server or worker's catalog. See [standard component examples](headless.md).

The optional star scene uses files in [public](../public). The image slot expects the demo's `/api/images` endpoint. Provide these assets and services or remove their catalog entries when adapting the source. The [architecture guide](architecture.md) covers the wire protocol and state strategy in Chinese.

### Recommended input types

For the 70 standard tags, `promptFor({ mode: "display" })` keeps the short release signatures. To opt into the [typed prompt](../prompts/generated-display-typed.txt), use `promptFor({ mode: "display", displayTemplate: "typed" })`. You can switch prompts without changing the renderer. Detailed documentation and custom component signatures use the recommended input types.

For a new component, prefer precise Zod schemas in `props`. The SDK formats arrays, unions, object fields, fixed tuples, dates and numeric ranges in the generated catalog. When older clients already supply multiple shapes, `promptTypes` can recommend one shape while `props` continues to validate the existing inputs.

```ts
import { defineComponent } from "@intelligent-ui/react/protocol"
import { z } from "zod"

export const readings = defineComponent({
  name: "Readings",
  description: "A sequence of temperature readings",
  display: true,
  props: z.object({ values: z.array(z.union([z.number(), z.string()])).optional() }),
  promptTypes: { values: z.array(z.number()) },
  example: '<Readings values={[12,15,18]}/>',
})
```

The generated field is `values?:number[]`. The question mark comes from `props`. A string array still passes validation and reaches the view unchanged. The registration rejects unknown prop keys. Keep the recommended values compatible with the view and runtime schema. This field does not enable repairs or change the JSX grammar. A numeric array still needs brackets inside braces. See the [standard declarations](../packages/react/src/protocol/catalog/presentation.ts).

## Host design systems

Keep the model-facing component name, props, events and action contracts stable. The host supplies the React views. The default adapter combines shadcn/ui, Radix, React DayPicker, Recharts and native controls. The package includes compiled Tailwind v4 styles. Import `@intelligent-ui/react/shadcn/styles.css` once. See the [standard dashboard](../apps/demo/examples/standard.tsx) for host events. To change only colors, override the scoped CSS variables on a parent. For a design system, use the same provider around either `Display` or `Renderer`. See the [complete Radix Themes demo](../apps/demo/examples/themes.tsx).

```tsx
import { Display, UIProvider, type HostViews, type ButtonView } from "@intelligent-ui/react/display"
import "@intelligent-ui/react/styles.css"
import { Theme, Card, Button } from "@radix-ui/themes"
import "@radix-ui/themes/styles.css"

const views: HostViews = {
  card: ({ props, children }) => (
    <Card><strong>{String(props.title ?? "")}</strong>{children}</Card>
  ),
  stat: ({ DefaultView, ...input }) => (
    <Card variant="surface"><DefaultView {...input} /></Card>
  )
}

const HostButton: ButtonView = ({ color, className, ...rest }) =>
  <Button {...rest} radius="full" />

export function Orders({ open }: { open: (id: string) => void }) {
  return (
    <Theme>
      <UIProvider views={views} Button={HostButton}>
        <Display source={'<card title="Orders"><button action="open" value="42">Details</button></card>'}
          actions={{ open }} />
      </UIProvider>
    </Theme>
  )
}
```

Define the map once per design system. Nested providers inherit unspecified entries. The `Button` slot gets native button props including the checked handler, disabled flag, button type and label. Forward those props. Replacing the entire `button` view instead also replaces that behavior. For trusted views, `DefaultView` preserves the built-in behavior while letting you add a wrapper. Model-controlled input cannot register a view or widen a component allowlist. No theme name or React source is sent by the provider. Some built-in contracts still expose presentation hints such as size or semantic color. A host can ignore or map those hints.
