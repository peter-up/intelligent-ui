# Contributing to Intelligent UI

Work from the monorepo root. Run `npm run dev:web` for Playground and Chat demo. Start with Node 24 and `npm ci`. Run `npm run dev` for the local application and open [the standalone example](http://127.0.0.1:5173/examples/embed.html) or [the playground](http://127.0.0.1:5173/#playground/rating). The default examples work without credentials.

## Where to make changes

| Change | Code and tests |
| --- | --- |
| Parsing and recovery | [Compiler](packages/react/src/compiler) · [prefix equivalence tests](tests/compiler.test.ts) |
| Wire format, state and patch ordering | [Protocol](packages/react/src/protocol) · [runtime](packages/react/src/runtime) · [snapshots](tests/snapshots.test.ts) |
| UI component | [Shared definitions](packages/react/src/protocol/catalog) · [registration tests](tests/definitions.test.ts) |
| React integration | [Hook](packages/react/src/react) · [example](apps/demo/examples) · [session tests](tests/public-api.test.ts) |
| Agent instructions | [Prompt guide](prompts/README.md) · [prompt tests](tests/prompt.test.ts) |

Keep the compiler independent of React and provider credentials. Treat generated programs as untrusted input. Never evaluate model code in the host. When adding a component, describe its inputs and events in one definition, add a runnable example, and regenerate the derived files with `npm run generate`.

## Before opening a pull request

1. Run `npm run format` and `npm run check`. Review any generated changes.
2. Install Chromium once with `npx playwright-core install chromium`. Use `npm run verify` for changes to the browser, compiler, runtime or transport.
3. Include reproduction steps and describe any changes to public contracts or persisted data. Prefer small synthetic fixtures.
4. Keep credentials, local conversations, captures, build outputs and evaluation logs out of the patch. If a new distribution file is intentional, review the allowlist in [release-files.ts](scripts/release-files.ts).
5. Use the [security policy](SECURITY.md) to report security issues privately.

Contributions should be available under the project's [MIT license](LICENSE). Keep upstream copyrights and notices with any third-party material.
