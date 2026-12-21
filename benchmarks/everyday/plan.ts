import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { promptFor } from "@intelligent-ui/react/server";
import { standardNames } from "@intelligent-ui/react/protocol";
import { everydayBriefs, bands } from "./questions";

export const everydayArms = ["previous", "first"] as const;
export type EverydayArm = (typeof everydayArms)[number];
export const labels: Record<EverydayArm, string> = {
  previous: "Previous mixed",
  first: "Markdown First",
};
export function everydayPrompts() {
  const previous = readFileSync(
    "benchmarks/everyday/previous.txt",
    "utf8",
  ).trim();
  const first = promptFor({ mode: "display" });
  assert.notEqual(first, previous);
  assert.deepEqual(previous.split("\n").slice(3), first.split("\n").slice(3));
  assert.equal(standardNames.length, 70);
  for (const s of [previous, first]) {
    assert.ok(!/\p{Script=Han}/u.test(s));
    assert.equal(
      s.slice(s.indexOf("Props with ? are optional.")),
      previous.slice(previous.indexOf("Props with ? are optional.")),
    );
    for (const name of standardNames)
      assert.ok(
        s.split("\n").some((l) => l === name || l.startsWith(name + "(")),
        name,
      );
  }
  return { previous, first };
}
export function validatePlan(
  plan: readonly {
    brief: string;
    repeat: number;
    format: string;
    band: string;
  }[],
  arms: readonly string[],
) {
  assert.equal(everydayBriefs.length, 20);
  assert.equal(new Set(everydayBriefs.map((q) => q.name)).size, 20);
  for (const b of bands)
    assert.equal(everydayBriefs.filter((q) => q.band === b).length, 5);
  assert.equal(plan.length, 20 * 4 * arms.length);
  for (const q of everydayBriefs) {
    assert.doesNotMatch(q.prompt, /\p{Script=Han}|markdown|jsx|component/iu);
    for (const arm of arms) {
      const matches = plan.filter(
        (t) => t.brief === q.name && t.band === q.band && t.format === arm,
      );
      assert.deepEqual(
        matches.map((t) => t.repeat),
        [1, 2, 3, 4],
      );
    }
  }
}
