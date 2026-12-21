# Headless generative UI

The [sales dashboard](http://127.0.0.1:5173/examples/standard.html) renders a [single answer](../apps/demo/examples/standard.dil) as charts, tables, forms and dialogs. Its [React host](../apps/demo/examples/standard.tsx) handles actions. The 70 standard tags and 43 compatibility tags are case-sensitive. For example, `Card` and `card` have different contracts.

## Entry points

| Import from @intelligent-ui/react | Responsibility |
| --- | --- |
| `/protocol` | Define Zod props, events, actions, frames and patches without React |
| `/runtime` | Parse literal tags with `DisplayParser` or start an interactive session with `createUISession` |
| `/server` | Select components, build prompts, compile and stream responses |
| `/headless-react` | Bind to React with `Display`, `Renderer`, `useUIStream`, `UIProvider` and `registerView`. Supply your own views |
| `/display` | Render static answers with the default adapter without the compiler or QuickJS |
| `/shadcn` | Use the default shadcn/ui views with Radix, Recharts, React DayPicker and native controls |

See the [SDK](../packages/react) and [integration guide](integration.md) for installation, interactive sessions and custom components.

## Child contracts

Read the [component contract guide](child-contracts.md) for composing elements, expanding shorthand, declaring child slots, validating data and rendering custom views. The same tree reaches the adapter with either syntax.

## Share the catalog

Select the same components on the server and client. Include any required child components when choosing a subset.

```ts
import { standardNames } from "@intelligent-ui/react/protocol"
import { promptFor } from "@intelligent-ui/react/server"

const system = promptFor({ mode: "display", components: standardNames })
```

The standard Display call above uses the Markdown + UI prompt by default. Pass `verbosity` explicitly for compact or detailed instructions. Models receive names, fields, allowed relationships and events. Styles and business logic stay in your app. The [public catalog](../third_party/generative-ui-bench/catalog/public-catalog.json) informs the [contracts](../packages/react/src/protocol/catalog/standard.ts) and [examples](../packages/react/src/protocol/catalog/samples.ts). A view can use `parts` for data children such as `Series`, `Col` and `SelectItem`. Use `children` for ordinary layout.

```tsx
import { Display, ShadcnProvider, UIProvider } from "@intelligent-ui/react/display"
import { standardNames } from "@intelligent-ui/react/protocol"
import "@intelligent-ui/react/shadcn/styles.css"

export function Preview({ source }: { source: string }) {
  return (
    <div className="brand">
      <ShadcnProvider onAction={action => console.log(action.type, action.name)}>
        <UIProvider views={{
          Badge: ({ props }) => <mark>{String(props.text ?? "")}</mark>,
        }}>
          <Display source={source} components={standardNames} />
        </UIProvider>
      </ShadcnProvider>
    </div>
  )
}
```

```css
.brand {
  --iui-primary: #174939;
  --iui-on-primary: white;
  --iui-radius: 12px;
  --iui-card: white;
  --iui-ink: #182d24;
  --iui-border: #d6e4de;
  --iui-chart-1: #0e8567;
}
```

`UIProvider` overrides only its subtree. Wrap an existing view with `DefaultView` or replace buttons with the `Button` prop. See the [theme example](../apps/demo/examples/themes.tsx). English is the default language for SDK labels. `ShadcnProvider locale="zh"` explicitly opts into translated control labels. Host and model content keep their original language.

## Actions and recovery

The Display parser accepts literals. Host React components handle tabs, collapsible panels and date selection. `ShadcnProvider.onAction` receives `{ component, type, name, value }`, where type is `click`, `change` or `submit`. Bound interactive events go to the session first. The compatibility tag `button` uses the `Display.actions` allowlist.

Validate actions, permissions and payloads in your application. Use `resolveImage` to map approved resources to trusted URLs. Never automatically execute model-provided URLs or code.

`Display` validates before attempting a [declared repair](normalizer.md). Pass `strict={true}` to disable repairs. Standalone `parseDisplay` defaults to strict mode. Register new semantics in the [protocol module](../packages/react/src/protocol/catalog/custom.ts) using `defineComponent`. Bind a [view](../packages/react/src/components/custom.tsx) using `registerView`. The combined React entry also accepts a `render` function. Run `npm run generate` to sync the prompts, component reference and Playground.
