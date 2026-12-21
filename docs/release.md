# v0.1.0 release checklist

This is a local v0.1.0 preview build. No command below pushes Git, creates a public release, deploys a site or writes to the npm registry. The root, site, chat demo and benchmarks are private npm workspaces or orchestration code. Only [@intelligent-ui/react](../packages/react/package.json) is configured for a future public package. Confirm the publisher's npm scope permissions and final GitHub destination separately before publishing.

## Build from a clean checkout

Use Node 24, npm, Git, tar and zip on macOS or Linux. The benchmark and browser tests require Chromium. No API key is needed.

```sh
npm ci
npx playwright-core install chromium
npm run release:check
npm audit --include-workspace-root
npm run preview:web
```

The full check runs formatting, generated docs, release file checks, tests, Node and browser builds, the local chat, a clean tarball consumer and both English demos under a project subpath. First-time dependency installation may use the network. The clean consumer is outside the checkout and uses TypeScript NodeNext, React, Vite dev and Vite production. It extracts and renders the React snippets from both READMEs. For just the SDK, run `npm run pack:sdk` and `npm run test:sdk`.

| Output | Contents |
| --- | --- |
| `output/intelligent-ui-0.1.0.zip` | Allowlisted source, licenses and both Benchmark v1.0 runs, ten historical datasets and syntax replay references |
| `output/intelligent-ui-react-0.1.0.tgz` | npm tarball with ESM, declarations, CSS and module workers with embedded WASM |
| `output/intelligent-ui-0.1.0-site.zip` | Playground, Chat demo and SDK download only |
| `output/SHA256SUMS` | SHA-256 checksums of these three build artifacts |

Verify the hashes inside the output directory with `shasum -a 256 -c SHA256SUMS`. Review the package contents with `tar -tzf intelligent-ui-react-0.1.0.tgz`. Rebuild the full set together if a source file changes. A new archive can carry different timestamps.

## Local acceptance

Open [Playground](http://127.0.0.1:4173/) directly, switch chart periods and compare the two custom shipment views. In [Chat demo](http://127.0.0.1:4173/#/chat), adjust the coffee sales slider, ask a follow-up and open the response in the editor. Test the editable counter, the repair example with strict mode on and off, and the 70 standard examples. Separately, run `npm run benchmark` and `npm run benchmark:preview`. On the [benchmark page](http://127.0.0.1:4174/v1/), switch runs, select an unsuccessful response, inspect its exact prompt and compare it with the downloaded CSV. The model-backed chat runs separately with `npm start` after building.

## Dependency review

The preview audit found four low-severity entries in the SDK production dependency tree, all associated with KaTeX (`GHSA-238p-pmpm-9mq7`). The workspace audit also found four high-severity entries in the A2UI benchmark dependency chain with Zod 3 (`GHSA-mrhx-c7xc-m3w5`). These are npm audit entry counts, including dependent packages.

The pinned A2UI packages require Zod 3. Keep the benchmark local with frozen inputs. The SDK and Pages builds exclude the A2UI integration. Review dependency compatibility and rerun both audits before publishing to npm. Run `npm audit --workspace @intelligent-ui/react --omit=dev` to check the SDK separately.

## Benchmark provenance

Check the current [release candidate archive](../benchmarks/archive/v1-release.json.gz) and [initial archive](../benchmarks/archive/v1.json.gz) separately. The README headline uses the [default prompt run](../benchmarks/v1/default.md) with 264 fresh generations. The five-framework tables use the earlier release candidate archive. Keep the prior renderer replay labeled as a regression check. Browser checks and the anonymized assisted review do not constitute an independent certification.

## Publishing later

1. Inspect the source archive, staged diff and Git history. Confirm the owner and visibility. Preserve the MIT and third-party notices. Enable a private security contact. Review the raw synthetic model outputs, API usage and saved decisions in [the benchmark archives](../benchmarks/archive).
2. Confirm npm ownership of the chosen scope. Recheck version, release notes, peer dependencies and tarball hashes. The package is ESM only. The demo, editor and server configuration are excluded.
3. Build with `npm run build:web`. For GitHub Pages, use only `apps/web/dist` as the site root. The Vite base is relative and routing uses hashes. No custom 404 handler or model credentials are required. Do not deploy the repository root or the local chat server. The source archive includes benchmark inputs and reviews. The static site includes the SDK download and excludes benchmark artifacts.
4. After owner approval, use the final project URL and published npm version to update both READMEs. Link directly to the Pages root for Playground and `#/chat` for Chat demo. Keep the local instructions for contributors. Publish the exact verified files with their checksums. Test installation again from the registry and verify the public URL.

The release checks inspect allowlisted files, expanded benchmark archives, npm files and text assets for common credential patterns. They do not replace manual review of repository history or a production security assessment.
