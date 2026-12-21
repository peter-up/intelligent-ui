# Third-party notices

The original source in this repository is released under the [MIT license](LICENSE).

## Billing replay

The [fixtures](fixtures) directory contains material from [Disdjj/intelligent-ui-demo at 33297b8](https://github.com/Disdjj/intelligent-ui-demo/tree/33297b8629c82fa5b7cc15dcd157ce90821463f3), copyright 2026 DJJ. Preserve the upstream [MIT notice](fixtures/LICENSE).

- The DIL source, fallback Markdown, compiled program and constant pool come from the upstream artifacts. The compiled program is distributed as a text fixture for QuickJS.
- The gzip file contains a filtered subset of the upstream sanitized stream, record 295. It retains 200 UI deltas. The example text uses consistent aliases. Resource UUIDs in the constant pool and stream are replaced by local identifiers.
- The sample is a simulation. No account data, payment service or private API access is required to run the replay. Upstream runner bundles and proprietary platform clients are not included.

## Visuals and dependencies

The [local UI primitives](packages/react/src/adapters/shadcn/ui/) are adapted from the [shadcn/ui New York registry](https://github.com/shadcn-ui/ui/tree/main/apps/v4/registry/new-york-v4/ui), copyright 2023 shadcn. Local changes include imports, integration and formatting. Keep the [MIT license](third_party/shadcn-LICENSE.txt) with distributions.

The application uses Lucide icons, including visible icons in the documentation screenshots. See the [Lucide and Feather notices](third_party/lucide-LICENSE.txt). The product mark is provided in [public/intelligent-ui.svg](public/intelligent-ui.svg). The [landscape script](scripts/landscape.ts) generates the local background textures.

The source archive excludes dependency installations and built bundles. Dependencies have their own licenses. Consult the [lockfile](package-lock.json) and the installed package notices when redistributing bundled assets. Wikimedia results are fetched on demand and have their own attribution and reuse terms.

Intelligent UI is an independent project. References to OpenAI and ChatGPT describe the research and compatibility work. No affiliation or endorsement is implied.

The static site bundles Inter and JetBrains Mono via Fontsource. Their OFL texts are included in the site as inter-license.txt and jetbrains-mono-license.txt. The site uses Sucrase for JSX fragments in the local interactive editor. The SDK uses esbuild on Node and includes worker dependency notices in its tarball.

## Generative UI Bench

The frozen tasks and reference catalog in [third_party/generative-ui-bench](third_party/generative-ui-bench/) are from [Thesys Inc., Generative UI Bench](https://github.com/thesysdev/generative-ui-bench), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original briefs and catalog are included unchanged apart from final newline normalization. See the [dataset notice](third_party/generative-ui-bench/LICENSE-DATA.md) and the [upstream MIT license](third_party/generative-ui-bench/LICENSE) for the bundled protocol code. The project derives [standard component contracts](packages/react/src/protocol/catalog/standard.ts) and examples from the reference catalog. This project adds its own Display, mdocui, OpenUI Lang and A2UI mappings, translations of two examples, checks and scoring. Its results are independent of the upstream leaderboard.

The [archived runs](benchmarks/archive) include generated responses, timing, token counts and project-specific scoring for the public tasks. See [reproduction](REPRODUCE.md). The [seven normalization fixtures](tests/fixtures/openui) are synthetic GPT-6 Luna completions generated for this project from the above briefs in run `2026-12-20T11-20-37-567Z`. Names, addresses, account examples and amounts are demo data. The test manifest keeps the original indexes and SHA-256 digests.

The optional example uses [Radix Themes](https://github.com/radix-ui/themes). Only the example entry imports its stylesheet and components. It is not a dependency of the standalone Display entry.
