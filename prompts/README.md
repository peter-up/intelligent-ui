# SDK prompts

The SDK builds English system messages. The user-facing answer follows the user's language. Custom component descriptions, actions, examples and user text are preserved as supplied. Generate prompts with the same component allowlist and action contracts that the host accepts.

## Preview without calling a model

Run from the repository root. These commands print only the system message.

```sh
npm run --silent prompt
npm run --silent prompt -- --basic
npm run --silent prompt -- --enhanced
npm run --silent prompt -- --display --components=card,stat,button --minimal
npm run --silent prompt -- --display --components=card,stat,button --detailed
npm run --silent prompt -- --components=text,slider --compact
```

Display uses **Markdown + UI** by default. Call `promptFor({ mode: "display" })` for the 70 standard tags. The model can answer in plain Markdown or insert a live JSX block between paragraphs. The current renderer accepts both composed and short forms. Set `displayTemplate: "preferred"` for the single-recommendation template from study C, or `displayTemplate: "compatibility"` for the lowercase catalog. Supplying legacy `displayActions` without a component list selects that compatibility path. Interactive prompts share the same field descriptions.

The [standard introduction](standard-display.md) and generated catalog produce the [default prompt](generated-display.txt). Use `npm run --silent prompt -- --display` to inspect it in a default environment. The historical [A/B/C study](../benchmarks/ABC.md) retains its original prompts. With the standard catalog, omitted verbosity and explicit `minimal` use the new introduction. Compact and detailed still expose the per-component syntax preferences. Passing an explicit empty allowlist requests Markdown only. Registering a custom Display component can add instructions to the unfiltered default. Supply a component list to pin the catalog.

The [five-prompt study](../benchmarks/README.md) gives the first three benchmark-specific templates distinct names. Its Minimal treatment differs from the SDK's minimal setting.

## Smaller Display catalogs

Use [Basic](generated-display-basic.txt) for 8 tags (158 tokens) or [Enhanced](generated-display-enhanced.txt) for 16 tags (273 tokens). Both use a short catalog derived from component fields and declared child groups. The [preset guide](../docs/integration.md#display-presets) shows how to share the exact allowlist with the renderer. The 70-tag Standard prompt is unchanged.

## Contracts and token budget

The [child contract](../docs/child-contracts.md) defines accepted child roles and syntax independently of generation. The default 70-tag Markdown First prompt matches the [release message](../benchmarks/everyday/first.txt) at 1,059 system tokens with o200k_base. Set `displayTemplate: "typed"` with the standard minimal catalog to opt into [more specific prop shapes](generated-display-typed.txt) at 1,100 tokens. See the [264-response type study](../benchmarks/v1/prompt-types.md). The [previous mixed version](../benchmarks/everyday/previous.txt) used 1,068. The archived A prompt used 1,008, and the single-recommendation preset uses 1,062. The [offline output measurement](../benchmarks/SHORTHAND.md) is separate from these system counts.

## Generation preferences

The SDK derives types from Zod schemas. Set [`promptTypes`](../docs/integration.md#recommended-input-types) on a component to describe a narrower shape for generation. It leaves validation, accepted values, optionality and local repairs unchanged.

Each `defineComponent` declaration can specify `prompt.preferred` as `props`, `composed` or `shorthand`, with an optional English `example`, `hint` or `requires` list. This metadata affects generation only. A scoped example takes priority over the hint. Restricted catalogs omit examples that need unavailable tags. The JSX parser, normalizer and adapters retain the same input grammar.

See the [standard recommendations](../packages/react/src/protocol/catalog/presentation.ts) and [frozen-renderer results](../benchmarks/ABC.md). Form has a composed example with a Buttons shorthand child. Table uses short columns and rows with a typed action descriptor. PieChart uses aligned labels and values. No global preference overrules the per-component recommendation.

## Editing the templates

| Input | Role |
| --- | --- |
| [Interactive](system.md) and [filtered](interactive-filtered.md) | DIL syntax, state, callbacks and execution boundaries |
| [Display](display.md) | Literal JSX and a static dashboard |
| [Minimal display](minimal-display.md) and [minimal interactive](minimal-interactive.md) | Short instructions for the compatibility catalog |
| [State](state-json.md) | JSON question and prior UI snapshots in interactive mode |
| [Contracts](../packages/react/src/protocol/catalog/index.ts) | Names, properties, events, examples and descriptions |
| [Builder](../packages/react/src/server/prompt.ts) | Component selection, actions, examples and message assembly |
| [Model request](../packages/react/src/server/model.ts) | Outbound messages and API usage |

Run `npm run generate` after editing. This regenerates the four prompt snapshots, [component reference](../docs/components.md) and [Playground manifest](../docs/playground.json). The SDK build embeds the template files. Consumer apps do not need this folder. Run `npm run docs:check` and `npm test` to check the result.

## Evaluation

`npm run eval` runs offline checks. `npm run eval:live` makes billable model requests using the configured credentials. The separate benchmark has its own [generation and replay commands](../benchmarks/README.md).
