# Paired output token benchmark

See the [live shorthand comparison](SDK-SHORTHAND.md) for 368 fresh answers generated after the child-contract refactor.

The [encoder](shorthand.ts) compares two representations of the same Display trees. It reads 368 [archived GPT-6 Luna responses](archive/sdk.json.gz). **334 of the 367 eligible responses became shorter. The aggregate saving was 30,560 tokens (11.90%).**

| Source batch | Eligible | Shorter | Composed tokens | With shorthand |  Saved |
| ------------ | -------: | ------: | --------------: | -------------: | -----: |
| SDK Minimal  |      184 |     165 |         136,704 |        123,043 |  9.99% |
| SDK Compact  |      183 |     169 |         120,127 |        103,228 | 14.07% |
| Combined     |      367 |     334 |         256,831 |        226,271 | 11.90% |

## Reproduce locally

Run `npm ci` and `npm run benchmark:shorthand` from the repository root. No browser, credential or model request is needed. Find the two serialized sources, counts, exclusions, brief and response index in `output/shorthand/report.json`. The [component guide](../docs/child-contracts.md) explains each form.

1. Parse each saved answer with the current Display pipeline and the same list of 70 components. Include trees with successful normalization. Exclude remaining parser errors. Only response 5 was excluded. Its transfer field contained two inputs with no unambiguous split.
2. Serialize the canonical tree using nested components without formatting whitespace. Use the same serializer for both sides.
3. At each node, consider the short syntax declared for that component. Retain a candidate only when it uses fewer tokens and strict parsing yields the same node. Keep the composed spelling if no candidate helps. Count the entire response again to account for token boundaries.
4. Strictly parse both final versions and compare both trees with the original, including values, field names, child order, types and action payloads. Any mismatch fails the run. Count with `o200k_base`.

The [composed sales demo](http://127.0.0.1:4173/#/playground/composed) and [shorthand demo](http://127.0.0.1:4173/#/playground/shorthand) provide a separate example. With inter-tag indentation removed, they use 154 and 113 tokens respectively.

## Limits

This measures available compression under a greedy encoding policy. The source markers SDK Minimal and SDK Compact describe the original batches. The new prompts were not used to regenerate them. Actual models may choose different spellings, add content or omit information. A smaller serialized tree does not establish lower API billing, latency or a particular task success rate. Original API usage and browser scores remain in the [SDK study](SDK.md).
