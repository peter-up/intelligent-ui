# Changelog

## [0.1.0 · Preview](https://github.com/peter-up/intelligent-ui/releases/tag/v0.1.0)

The first Intelligent UI preview lets React applications render streamed Markdown, component trees and stateful views. The SDK API is experimental.

### Build with React

- Use Display for Markdown, tables, charts and local controls. The default Markdown First prompt exposes 70 standard components. Display works without a compiler or worker.
- Use Interactive for model-authored state and calculations. The Node compiler streams updates to an isolated QuickJS worker.
- Define custom components with `defineComponent`. Share props, child slots, prompt preferences and validation between the model-facing catalog and the renderer. Replace the default shadcn/ui views with your own React adapter.
- Inspect the actual model prompt, validation errors and repairs. Strict mode rejects malformed tags. The tolerant parser recovers spaced tags and explicitly declared wrappers without changing valid follow-up actions.

### Try it and reproduce the results

- Explore the English Playground and local Chat demo without an API key. The separate local server supports optional model calls.
- The release candidate freezes the corrected card headers and pipe-delimited tag recovery. Its 1,320 fresh answers are separate from the initial run and renderer replay.
- Benchmark v1.0 compares five Display integrations on 920 screen requests and 400 everyday requests. Use [the reproduction guide](REPRODUCE.md) to replay all 1,320 archived answers with no key.
- Run [the earlier everyday display study](benchmarks/everyday/README.md) and [the benchmark suite](benchmarks/README.md) offline. Archived answers include prompts, usage, timing and review decisions. Renderer replays are labeled separately from live generation results.
- Install the React SDK from the preview tarball using the [quick start](README.md#react-quick-start). See [integration notes](docs/integration.md), [release checks](docs/release.md), [security boundaries](SECURITY.md) and [third-party notices](NOTICE.md).
