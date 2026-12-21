# Security policy

## Reporting

Report issues against the current source privately to the repository maintainers. Use the repository's private vulnerability reporting option when available. If it is unavailable, ask a maintainer for a private channel without posting sensitive details. Include the affected revision, environment, a minimal synthetic input and the observed impact. Do not send API keys, raw conversations or production data.

## Trust boundaries

- The demo binds to loopback. There is no public login, tenant isolation, remote rate limiting or per-user billing. Keep it local. Before exposing a service, implement authentication, authorization, request limits and storage isolation appropriate to the deployment.
- Display mode accepts static attributes. Register trusted React views only. Validate structured button payloads with a strict action schema, then check permissions in the host. A component list constrains rendered tags and does not authorize data access. Treat saved UI frames and patches as private application data.
- In interactive mode, model-authored JavaScript runs in a QuickJS worker with memory, instruction, time and output budgets. The UI host accepts structured updates and validated events. The HTML preview runs scripts only after user action, inside a separate VM with a virtual DOM. These controls do not constitute a production security audit.
- Keep keys in the server environment. Do not use a Vite-exposed variable for secrets. A configured model provider receives recent history and, by default, one state snapshot. Model requests can incur charges. The API key belongs to that provider. Never change the base URL to an untrusted endpoint.
- Conversation history, model inputs, and interface state persist in the browser's local storage. The demo server temporarily caches view states in memory. Clear site data and restart the process to remove the respective copies. The prompt inspector shows user text and history. Review screenshots and exports before sharing.
- Online image lookup sends a query to Wikimedia after confirmation. Loading an image makes a browser request to the returned Wikimedia host. Clipboard writes requested by the guest require user confirmation in the demo.

## Release hygiene

Use [the release checklist](docs/release.md). The source preflight detects specific credential patterns, unexpected files and local paths. It cannot identify every secret or review repository history. If a credential is exposed, revoke it at the provider, replace it, and review affected logs and history.
