# @intelligent-ui/react

Render streaming responses as React UI. Display mode reads static tags and host actions. Interactive mode compiles stateful responses on a Node server and runs their programs in a QuickJS worker. This independent project references [OpenAI’s Intelligent UI architecture](https://openai.com/index/how-we-built-intelligent-ui/).

## Install the v0.1.0 preview

Use Node 22.13+, React 19, React DOM 19, Zod 4 and an ESM bundler with module worker support. The tarball has been tested with Vite. In an existing React app, download the SDK to the project folder and run

```sh
npm install ./intelligent-ui-react-0.1.0.tgz zod
```

```tsx
import { Display } from "@intelligent-ui/react/display"
import "@intelligent-ui/react/styles.css"

export function Message({ source }: { source: string }) {
  return <Display source={source} components={["Card", "TextContent"]} />
}

// <Message source={'<Card><TextContent text="Ready"/></Card>'} />
```

The stylesheet is prebuilt. No Tailwind plugin is required. Built-in controls default to English. Use `ShadcnProvider locale="zh"` to opt into localized Chinese labels. Content is supplied by the host or model.

## Smaller Display catalogs

Import `displayPresets` from `@intelligent-ui/react/protocol`. Choose `basic` (8 tags), `enhanced` (16 tags) or `standard` (70 tags). Basic covers cards, text, buttons, progress and expandable details. Enhanced adds images, bar and line charts, single choices and checklists. Use Markdown for simple tables. The existing Display default and Interactive runtime are unchanged.

Call `promptFor(displayPresets.basic)` on the server. Pass the same preset to `createUIResponse(chunks, displayPresets.basic)` or use `<Display {...displayPresets.basic} source={text} />` to render the accumulated text in React. The host controls any button actions through `ShadcnProvider`.

## Standard display prompts

Display defaults to **Markdown First, Components When Needed**. It favors Markdown for text, lists and simple tables. Call `promptFor({ mode: "display" })` for the 70 standard tags. The model can answer in plain Markdown or insert a live JSX block between paragraphs. The current renderer accepts both composed and short forms. Set `displayTemplate: "preferred"` for the single-recommendation template from study C, or `displayTemplate: "compatibility"` for the lowercase catalog. Supplying legacy `displayActions` without a component list selects that compatibility path. Interactive mode is unchanged.

```ts
import { standardNames } from "@intelligent-ui/react/protocol"
import { promptFor } from "@intelligent-ui/react/server"

const system = promptFor({ mode: "display", components: standardNames })
```

Use `<CardHeader title="Overview" subtitle="This week"/>` for a title and description. The default adapter can also display nested headings, labels and badges. Declare table actions with `<Col type="action" .../>` and validate them in the host. Text cells never become executable by inference.

## Shorthand and child contracts

Use compact literal attributes or nested components. Both resolve to the same tree in Display and Interactive mode. For example, `<Select name="size" options={["S","L"]}/>` expands to two SelectItem children. The allowlist must include both tags. Tables accept columns and rows, charts accept named series, and forms accept a submit label and directly nested labeled inputs.

A `defineComponent` declaration can specify `children` with kind `content`, `none`, `text`, `single`, `collection` or `slots`. Declare `shorthand` for supported input formats. Views can use `children`, raw `parts`, named `slots` and `renderSlot`. Older custom components default to ordinary content. Use the same declarations in the server, worker and browser where applicable.

## Independent prompt preferences

In a `defineComponent` declaration, use `prompt: { preferred: "composed" }` for nested content, `"props"` for a property-based example or `"shorthand"` for a declared short form. Optional `example`, `hint` and `requires` fields describe the recommendation. For example, an option list with an existing options shorthand can use this setting.

```ts
prompt: {
  preferred: "shorthand",
  example: '<ChoiceList options={["Tea","Coffee"]}/>',
  requires: ["ChoiceValue"]
}
```

This controls the model-facing example only. Other supported spellings remain valid, and changing UI views does not change this preference.

## Define a custom component

```tsx
import { z } from "zod"
import { defineComponent, Display } from "@intelligent-ui/react/display"

defineComponent({
  name: "Shipment",
  description: "Destination and delivery status",
  display: true,
  props: z.object({ city: z.string(), status: z.string() }),
  example: '<Shipment city="Brooklyn" status="In transit" />',
  render: ({ props }) => <strong>{props.city} · {props.status}</strong>
})

export function Shipping() {
  return <Display source={'<Shipment city="Brooklyn" status="In transit" />'} />
}
```

Register once at module scope. To generate prompts on a server, use `defineComponent` from `@intelligent-ui/react/protocol` in a shared module without a render function. Import that module on both sides and call `registerView` from `@intelligent-ui/react/headless-react` in the client. Use `UIProvider` for per-tree overrides. The bundled worker has the built-in contracts. Registering views in a browser does not transfer custom callbacks or validators to another process.

## Entrypoints

| Import suffix | Use |
| --- | --- |
| `/display` | Static display and streaming source with default components |
| package root | Renderer, useUIStream and the default React adapter |
| `/headless-react` | React bindings with host-provided views |
| `/shadcn` | Default component views, image resolver and action callbacks |
| `/protocol` · `/normalizer` | Component contracts, validation and repair diagnostics |
| `/server` · `/compiler` | Node prompt generation, response streaming and compilation |
| `/runtime` · `/components` | Streaming sessions and component registration |

Model output is untrusted. Keep API keys on the server, limit the component set, check action permissions on the host and serve workers from your own origin. The sandbox does not replace application authorization. The demo-only image and sky features need host-supplied assets or endpoints.

MIT. See the included third-party notices for the adapted catalog and dependencies.
