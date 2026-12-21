# Normalization and repair diagnostics

The [Normalizer](../packages/react/src/normalizer/index.ts) uses declarative component contracts independently of React, shadcn/ui and QuickJS.

## Shorthand and repairs

The [canonicalization step](child-contracts.md) expands explicitly declared syntax before the validation and recovery steps. A short Table and a composed Table both use Col data children. A Form submit label generates a Buttons group. Expansion preserves existing event bindings and never synthesizes event code. Generated tags must be enabled. Mixing conflicting short and long inputs fails locally. Valid shorthand works with strict parsing and does not add a repair entry.

## Validate first

Valid nodes retain their original references and generate no repair records. On an invalid node the normalizer preserves individually valid fields, tries the permitted repairs, then validates the complete result. If that fails the candidate is discarded.

- A valid enum such as `draft` takes precedence over a conflicting alias. String identifiers keep leading zeros. Explicit empty text wins over child text.
- Missing required fields need an unambiguous source. Two competing aliases or an alias and child text leave the error unresolved.
- Built-ins do not implicitly convert strings and numbers. Declare conversions in your Zod schema. Preserve identifiers beyond the safe integer range as strings. The normalizer cannot restore precision already lost during parsing.
- Bare enums are considered only after literal parsing fails. Valid booleans and null remain literals. Actual registered components take priority over compatibility wrappers.

Your schema still controls defaults, conversions and unknown fields. Repairs do not establish business correctness. Use strict mode to turn them off.

## Chart data in Display mode

The `Series` contract opts into `normalize.seriesData`. Strict parsing rejects malformed input. The tolerant Display parser uses only data present in the output for these two repairs.

- `array-brackets` can recover `values={14, 9, 22, 17}` on a self-closing series directly inside a chart with four labels. It requires at least two exact decimal literals, one per label. It skips expressions, strings, unsafe numbers, ambiguous thousands separators and mismatched counts. A valid array always wins.
- `nest-data` uses the same adjacency checks at the document root and inside a Card. Only an empty chart immediately followed by a complete group of matching series can take those children. Duplicate series, conflicting data, intervening content or the wrong number of values prevent the move. Root grouping waits for the final chunk.

No missing points or select options are inferred. The optional request-based behavior remains separate. [Replay the two archived batches](../benchmarks/v1/prompt-types.md#renderer-replay).

## Declare rules with defineComponent

Use the [shared contract](../packages/react/src/protocol/catalog/custom.ts) on both sides and register the React view separately.

```ts
import { z } from "zod"
import { defineComponent } from "@intelligent-ui/react/protocol"
import { parseDisplayWithDiagnostics } from "@intelligent-ui/react/runtime"

const count = defineComponent({
  name: "CountLabel",
  description: "Count with a visible label",
  display: true,
  props: z.object({
    count: z.number(),
    tone: z.enum(["quiet", "bright"]),
    caption: z.string()
  }),
  normalize: {
    aliases: { n: "count" },
    enumAliases: { tone: { low: "quiet" } },
    bareEnums: { tone: ["quiet", "bright"] },
    textFromChildren: "caption"
  },
  example: '<CountLabel count={2} tone="quiet" caption="people"/>'
})

const { tree, repairs, diagnostics } = parseDisplayWithDiagnostics(
  '<CountLabel n={2} tone="low">people</CountLabel>',
  { components: [count.name] }
)
```

The result has numeric count 2, tone `quiet`, caption `people`, no children and three repairs. There are no remaining diagnostics.

| Rule | Code | Scope |
| --- | --- | --- |
| `aliases` | `prop-alias` | Fill a missing invalid field from one source |
| `coerce` | `coerce` | Legacy opt-in for reversible decimal and finite number conversions. Unsafe integers are rejected |
| `bareEnums` | `bare-enum` | Read allowlisted identifiers like `variant={number}` without evaluating expressions |
| `enumAliases` | `enum-alias` | Replace an invalid enum. Use `{ value, copyTo }` to copy the original to an unset field |
| `textFromChildren` | `child-text` | Move nonempty text children into a missing required field |
| `singleChildDefault` | `schema-default` | Default an invalid single-series bar chart variant to grouped. Preserve stacked, omitted values and multi-series intent |
| `liftNested` | `lift-nested` | Repair invalid single-input slots by moving complete trailing fields to allowed sibling positions in order |
| `transparentWrappers` | `unwrap` | Remove an explicitly allowed, attribute-free outer tag around exactly one valid child |
| Display scanner | `tag-space` | Recover horizontal whitespace before a registered component name |
| `group` | `group` | Interpret an attribute-free wrapper in an allowed parent. A standard Card accepts a transparent div wrapper |

The [rules](../packages/react/src/normalizer/rules.ts) and [standard components](../packages/react/src/protocol/catalog/standard.ts) define the allowed parents and inputs. Ambiguous inputs remain unresolved. Event, expression, key and component restrictions still apply.

### Display tag recovery

Display accepts two narrow repairs during tolerant parsing. Neither changes the input string, the prompt, the component catalog size or Interactive DIL.

- **Transparent wrapper.** The `CheckBoxGroup` contract declares `normalize: { transparentWrappers: ["Checklist"] }`. An unregistered `<Checklist>` may wrap one complete `CheckBoxGroup`. The wrapper must be balanced and free of attributes, text and additional children. The inner tree still has to satisfy the host allowlist, props, child slots and sibling keys. Unknown wrappers outside this declaration remain isolated. A registered component of the same name always takes precedence, even if the host disables it. To support another wrapper, declare its PascalCase name on the component allowed inside it.
- **Spaced tag.** At a component boundary or after a line break and indentation, the scanner accepts up to 16 spaces or tabs between `<` and a known Display name. For example, `< Form name="vote">` becomes `<Form name="vote">`. A spaced closing tag such as `</ Form>` must match the current open tag. The same attribute and component validation still applies. Inline comparisons, fenced and inline code, escaped text and quoted values retain their text.

- **Pipe-delimited documents.** A complete response surrounded by `<|Card|>` and `</|Card|>` can recover when all nested tags use the same leading pipe convention. This applies only to a single closed tree of registered, enabled components with no interleaved prose or code. The parser removes the extra delimiter characters at tag boundaries and reparses the whole document strictly. No controls are released on a partial or failed candidate. A successful repair records `tag-pipe`. Quoted values, including ordinary pipes, are left intact. Strict mode rejects this malformed syntax.

The parser holds provisional wrapped or spaced openings behind a loading placeholder until they close. Failed repairs are discarded. Strict mode rejects the malformed tags. A valid `FollowUpBlock` keeps its actions even when the user asks for a single-choice poll. The host decides what those actions mean.

See [regression tests](../tests/display-syntax.test.ts) and [the recorded replay](../benchmarks/everyday/README.md).

### Standard text and label recovery

`Label`, `Heading`, `Badge` and `TextContent` accept plain child text as a fallback when their required text prop is absent. `Series` can use `name` for a missing `category` and `Col` can use `header` for a missing `label`. The remaining required fields must validate. Explicit properties retain priority. No form names, data points or actions are synthesized. [Label rendering](integration.md#escaped-text-in-labels) is a presentation step and does not modify the tree or count as a normalization repair.

### Recovering misplaced chart and selector data

The catalog declares `adjacentData` on Card and FormControl. A `nest-data` repair groups consecutive orphan series with the immediately preceding empty chart when every series has a distinct category and a finite numeric value for each label. A single-input field can similarly reunite an empty Select with its misplaced SelectItem children. Conflicting keys, repeated option values, intervening nodes, existing series and ambiguous groups block these repairs. The parser can also reconcile the matching extra closing Select tag. A `series-values` repair supplies missing SingleStackedBarChart values from one matching series. Existing values are preserved.

A numeric table column can recover a failed literal such as `data={[620, 1_820]}`. This `numeric-separator` rule requires `type="number"` and a flat list of safe decimal integers. Quoted values, actions, IDs and expressions are never rewritten. Strict parsing still rejects the non-JSON literal.

Callout aliases include default → neutral, highlight → info and critical or destructive → error. Slider aliases default and single map to continuous. Unknown variants still fail validation. These are `enum-alias` repairs. The default adapter renders nested CardHeader content directly, so this change does not rewrite data or add repair records.

## Reading diagnostics

- `parseDisplay` defaults to strict validation. `parseDisplayWithDiagnostics` and `DisplayParser` enable repairs unless `strict: true` is passed. The original source remains intact.
- Read `parser.repairs` after tags close. Incomplete snapshots are provisional. Forking or rereading a snapshot does not double-count a repair.
- For React, use `<Display source={source} onRepairs={setRepairs} />`. Replace the previous list and handle remaining errors through `onDiagnostics`.
- Sessions and `useUIStream` expose `ui.repairs`. Interactive mode normalizes the tree after QuickJS evaluation. Worker diagnostics are separate from patches, state snapshots and model input.
- Non-React hosts can call `normalizeTree(tree)` and read `{ tree, repairs }`. Hosts still validate fields, events, slots, keys and allowed components. An existing tree lacks lexical information such as quotation marks.
- The inspector exposes `normalizationRepairs`. Browser replay stores both viewport results in `checks.json`.

Records include `code`, `component`, `field`, a zero-based tree `path` and summaries of `before` and `after`. Display source locations use one-based lines and UTF-16 columns. Structural repairs point to the parent. Interactive frames have tree paths only. Summaries can include up to 120 characters of user text. Redact them before exporting logs.

## Regression coverage

The [seven original responses](../tests/fixtures/openui) come from run `2026-12-20T11-20-37-567Z`. Tests verify the original SHA-256 digests offline.

| Sample | Strict failure | Source lines |
| --- | --- | --- |
| #5, #52 | TextContent missing text | 18, 4 |
| #14 | Bar chart with linear variant | 34 |
| #97 | Two bar charts and one bare enum | 44, 50, 99 |
| #25, #122 | Bare enum on numbered lists | 98, 36 and 44 |
| #7 | Amount nested under the destination account | 92 |

Run `npm run test:normalizer` for valid-output preservation, alias conflicts, numeric precision, unions, boolean and empty values, multi-series charts, cross-field constraints, the standard examples and ten repairs. Browser tests additionally exercise both viewports and worker diagnostics.
