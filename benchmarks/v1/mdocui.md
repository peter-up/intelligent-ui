# mdocUI 0.13.0 · Release replay

We replayed all 264 mdocUI replies from [the frozen five-framework run](README.md#frozen-release-run) after [@pnutmath reported a parser fix](https://github.com/peter-up/intelligent-ui/issues/5). The sample, English prompts, token counts and generation times are unchanged. No model requests were made.

| Renderer               | Screens, both widths |   Screens, task pass | Screens, all four | Everyday, both widths | Everyday, task pass |
| ---------------------- | -------------------: | -------------------: | ----------------: | --------------------: | ------------------: |
| 0.9.2, frozen          |              118/184 |     112/184 (60.87%) |             17/46 |                 80/80 |               80/80 |
| 0.13.0, version only   |              184/184 |             Unscored |          Unscored |                 80/80 |            Unscored |
| 0.13.0 with `voidTags` |              184/184 | **182/184 (98.91%)** |         **44/46** |                 80/80 |           **80/80** |

All 20 everyday questions passed on all four attempts in the reviewed replay. The original inputs and outputs averaged 5,532 tokens per screen attempt, or 5,592 tokens per successful screen with the revised grades. Keep this post-release replay separate from the five-framework ranking. The parser fixes were informed by these replies.

## What changed

Both `@mdocui/core` and `@mdocui/react` were pinned to 0.13.0 alongside the archived 0.9.2 versions. Each configuration used the same [browser harness](../openui/visual.ts), shared views, local interaction probes and Chromium 148.0.7778.96 at 390 and 1100 px. Each reply had to pass at both widths.

- Upgrading alone recovered all 66 browser failures. Of these, 65 had malformed-tag diagnostics. The other (#227) leaked markup and had an unclosed tag. For example, #9 now shows a usable search input after a malformed form tag. In #408 the due date starts on a new line instead of with a stray `n`.
- A non-empty heading can pass the browser checks. With 0.13.0 alone, #145 and #340 still had no tables or controls. The [adapter](../openui/browser.tsx) now derives `voidTags` from the same component definitions that declare no children. A leaf such as `Badge` without a closing slash can no longer absorb subsequent siblings. Both widths now show six tables and a transfer form in #145, and thirteen tables and a resource request form in #340.
- New five-framework manifests select 0.13.0 with `voidTags` for rendering. The v1 prompt builder and raw protocol diagnostic keep 0.9.2 for comparability. Frozen manifests continue to use the original renderer.

## Task review

The project assistant compared the 66 newly eligible screens and 15 previously eligible screens with changed evidence against the [original requirements](policy.md). Both widths were checked using rendered text summaries, controls, chart and table data, opened panels, local action probes and selected screenshots. The narrow-text scan flagged none of the 528 views. This targeted review was internal and the integration was known. Backend effects and every possible interaction were outside scope.

The [recorded decisions](mdocui-review.json) cover all 81 of these screens. The other 103 screens and 80 everyday replies retain their saved decisions after checking for changes in the evidence. The [runner](mdocui.ts) verifies the archive digest, rechecks the baseline browser failures and stops on unexpected changes.

- 65 of 66 newly eligible screens passed review. In #1031, the platform checkboxes choose publishing destinations and the shortcuts filter analytics. The task requires a filter for the entire studio, including the schedule and inbox.
- All six previous task-review misses (#145, #337, #340, #437, #706 and #729) regained the missing data or controls and passed.
- We corrected one earlier assessment. In #478 the administrator can submit a course proposal for approval but cannot approve it. This limitation was already present in the original reply.

That gives 112 + 65 + 6 − 1 = **182** screen passes. The original archive and grades remain unchanged.

## Reproduce offline

With Node 24, run `npm ci` and `npx playwright-core install chromium` once. Then run `npm run benchmark:mdocui`. No API key is needed.

Open `output/mdocui/void/2026-12-21T02-15-25-658Z/rendered/index.html` for the reviewed results, CSVs, raw replies and both screenshots per reply. The matching `baseline` and `version` folders contain the 0.9.2 and version-only screenshots and checks. The [source archive](../archive/v1-release.json.gz) is the same one used by `npm run benchmark:replay`.
