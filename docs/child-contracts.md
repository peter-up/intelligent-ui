# Component contracts and shorter JSX

A component's `defineComponent` declaration describes its props, events, child structure, accepted shorthand and recovery rules. The standard catalog still has 70 tags. The 43 public compatibility tags have explicit child policies as well. Applications can keep registering their own components. No industry-specific tags are required.

Try the same sales report in the [shorthand Playground](http://127.0.0.1:4173/#/playground/shorthand) and [composed Playground](http://127.0.0.1:4173/#/playground/composed). The form submits the same email and frequency fields. The chart and table receive the same data.

## Data flow

1. The [contract registry](../packages/react/src/protocol/catalog/define.ts) checks declarations and exposes the same metadata to the prompt builder, reference generator, validator and renderer.
2. Display scans literal JSX incrementally. Interactive DIL compiles on the server and produces a tree in QuickJS. Both paths [expand shorthand](../packages/react/src/protocol/catalog/shorthand.ts) before validation. No evaluation is needed for Display.
3. The [child resolver](../packages/react/src/protocol/catalog/children.ts) checks the accepted tags and counts. Canonical nodes are checked against the Zod prop schema. Recoverable errors use the [Normalizer](normalizer.md) and the result must pass validation. Shorthand is syntax and works even in strict mode. A successful expansion creates no repair entries.
4. The [React renderer](../packages/react/src/renderer/Renderer.tsx) resolves the host view or default adapter, partitions data children and passes through validated events. Child structures live in the protocol. The adapter controls the DOM, appearance, accessibility and local event handling.

The component mapping is similar to [passing components in MDX](https://mdxjs.com/docs/using-mdx/). MDX integrations compile documents to JavaScript. Here Display consumes incomplete model output, Markdown and a restricted literal syntax. It does not compile MDX, run imports or enable arbitrary HTML. Keep code samples fenced and use a host action or Interactive DIL when an operation is needed.

## Chart data

Standard chart contracts declare `chartData` on `defineComponent`. The [validator](../packages/react/src/protocol/catalog/chart-data.ts) checks the complete data before any adapter consumes it. Series charts require at least one series and one finite number per label in every series. Value charts require nonempty aligned arrays. Scatter datasets need finite points. Incomplete streams show a loading placeholder until the chart closes. Strict validation rejects missing data. Display can [recover explicit data from the current question](integration.md#recovery-with-the-current-question) when enabled.

## Two spellings, one tree

```mdx
<Table columns={["Tea","Units"]} rows={[["Oolong",81],["Jasmine",76]]}/>
```

```mdx
<Table>
  <Col label="Tea" data={["Oolong","Jasmine"]}/>
  <Col label="Units" data={[81,76]}/>
</Table>
```

Column descriptors also accept an explicit type. Use `columns={["Tea",{"label":"Order","type":"action"}]}` to request a row action. A label such as "Buy" stays plain text in an ordinary column. The host must authorize all operations.

```mdx
<Form name="report" submit="Send report">
  <Input name="email" type="email" label="Email"/>
  <Select name="frequency" label="Frequency" options={["Daily","Weekly"]}/>
</Form>
```

```mdx
<Form name="report">
  <FormControl label="Email">
    <Input name="email" type="email"/>
  </FormControl>
  <FormControl label="Frequency">
    <Select name="frequency">
      <SelectItem label="Daily" value="Daily"/>
      <SelectItem label="Weekly" value="Weekly"/>
    </Select>
  </FormControl>
  <Buttons><Button label="Send report"/></Buttons>
</Form>
```

A direct labeled input inside a form becomes a FormControl with that label and optional hint. The field retains its name, value and event bindings. The submit group is added only when the form closes. Existing explicit submit controls and a submit shortcut cannot be combined. Include the generated tags in the component allowlist.

| Component | Shorthand | Canonical child |
| --- | --- | --- |
| Select | `options={["A","B"]}`, `options={[["Daily","day"]]}` or objects with label and value | SelectItem |
| Table | Column names or descriptors with rectangular scalar rows | Col |
| LineChart, AreaChart, BarChart, HorizontalBarChart, RadarChart | `labels={["Mon","Tue"]} series={{"Tea":[4,5],"Coffee":[2,6]}}` | Series |
| Same charts | `category="Tea" data={[{"label":"Mon","value":4}]}` or labels with a single values array | Series |
| Buttons | `items={["Save",["Back","secondary"]]}` | Button |
| ListBlock | `items={["Tea",["Coffee","Hot"]]}` | ListItem |
| Steps | `items={[["Pay","Check total"]]}` | StepsItem |
| FollowUpBlock | `items={["See details","Compare"]}` | FollowUpItem |
| Button, Tag, ListItem, FollowUpItem, Blockquote, MarkDownRenderer, InlineCode | Direct plain text, for example `<Button>Save</Button>` | The declared text prop |

A single series can also use `yLabel` as the category and otherwise uses the field name `value`. Use an array of `{category, values}` objects when series order must be explicit. Series lengths must match the labels. Row widths, field types, duplicate option values and competing child sources are checked before rendering. Explicit props take priority over child text. Existing recovery-only text aliases continue to report repairs in tolerant mode.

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

## Declaring children

| Kind | Behavior |
| --- | --- |
| `content` | Ordinary nested text or components. This is the default for existing custom definitions without a child contract. |
| `none` | Leaf without children |
| `text` | Plain text only. Set `prop` to store it in a missing prop. Use `recoveryOnly` to preserve strict validation of the prop form. |
| `single` | Exactly one accepted component, with an optional slot name |
| `collection` | Typed children with an optional slot name, min, max and data flag |
| `slots` | Several named child groups with disjoint accepted tag sets and independent counts |

The following shared declarations can be imported on both client and server. The optional `uniqueBy` field checks the IDs supplied in the short form. Strings populate each field in `stringFields`, and tuples follow the declared field order.

```ts
import { z } from "zod"
import { defineComponent } from "@intelligent-ui/react/protocol"

export const choice = defineComponent({
  name: "ChoiceValue",
  display: true,
  props: z.object({ label: z.string(), value: z.string() }),
  description: "An available choice",
  example: '<ChoiceValue label="Tea" value="tea"/>',
  children: { kind: "none" }
})

export const choices = defineComponent({
  name: "ChoiceList",
  display: true,
  props: z.object({}),
  description: "Show available choices",
  example: '<ChoiceList options={["Tea","Coffee"]}/>',
  children: {
    kind: "collection", slot: "choices", accept: [choice.name],
    min: 1, max: 12, data: true
  },
  shorthand: {
    kind: "items", prop: "options", item: choice.name,
    fields: ["label","value"], stringFields: ["label","value"], uniqueBy: "value"
  }
})
```

Bind the view in React. Data children are available in source order. The view does not need to inspect the input syntax.

```tsx
import { registerView } from "@intelligent-ui/react/headless-react"
import { choices } from "./contracts"

registerView(choices, ({ slots }) => (
  <ul>
    {slots?.choices.map((item, index) => (
      <li key={index}>{String(item.props.label)}</li>
    ))}
  </ul>
))
```

Use `children` for the projected content, `parts` for the original canonical child nodes, `slots` for named node groups and `renderSlot?.("title")` to mount a named group. Data nodes are available to the parent without requiring a React view of their own. Existing UIProvider overrides continue to receive React children and `DefaultView`. Choose the data or the rendered representation once to avoid duplication.

`defineComponent` also accepts a `render` callback through a React entry. Keep custom validation and role declarations in the shared module. A server or worker needs the same registrations to recognize application-specific syntax. Custom components remain opt-in.

See [the generated component reference](components.md), [prompt templates](../prompts/README.md), [shorthand measurements](../benchmarks/SHORTHAND.md) and [the regression tests](../tests/contracts.test.tsx).
