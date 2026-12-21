import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { SCENARIOS } from "./catalog";
import { renderer, studyLayout, type Arm } from "./variants";
import { judgeStructure } from "./score";
import type { Usage } from "../../packages/react/src/server/model";

const run = process.argv[2];
if (!run || !/^[\dTZ-]+$/.test(run)) throw Error("Provide a run ID");
const dir = join(process.env.IUI_REPLAY_ROOT ?? "output/openui", run);
const file = (name: string) => join(dir, name);
const read = (name: string) => readFileSync(file(name), "utf8");
const manifest = JSON.parse(read("manifest.json"));
const { selected: formats } = studyLayout(manifest);
assert.deepEqual(
  manifest.questions.map(({ jsonUser: _, ...b }: Record<string, unknown>) => b),
  SCENARIOS,
);
export interface Raw extends Usage {
  index: number;
  time: string;
  brief: string;
  format: Arm;
  repeat: number;
  band: string;
  source: string;
  firstMs: number | null;
  totalMs: number;
  problem: string;
  visibleEstimate: number;
}
const rows: Raw[] = read("outputs.jsonl")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l));
assert.equal(rows.length, manifest.plan.length);
const seen = new Set<number>();
const ids: Record<string, string> = existsSync(file("blind.json"))
  ? JSON.parse(read("blind.json"))
  : {};
const starts = new Map(
  read("started.jsonl")
    .trim()
    .split("\n")
    .map((l) => {
      const t = JSON.parse(l);
      return [t.index, t.time];
    }),
);
const folder = file("blind");
mkdirSync(folder, { recursive: true });
const stats = rows.map(({ source, ...r }) => {
  const { brief, band, repeat, format, index, time } = r;
  assert.deepEqual(manifest.plan[index], { brief, band, format, repeat });
  assert.equal(starts.get(index), time);
  assert.ok(!seen.has(index));
  seen.add(index);
  const b = SCENARIOS.find((b) => b.name === brief)!;
  const score = r.problem
    ? {
        schema: false,
        assertions: false,
        issues: [r.problem],
        count: 0,
        root: null,
      }
    : judgeStructure(b, renderer(format), source);
  const { root, ...stages } = score;
  const key = (ids[index] ??= randomUUID().replaceAll("-", "").slice(0, 10));
  if (root && score.assertions)
    writeFileSync(join(folder, key + ".json"), JSON.stringify(root));
  return { ...r, ...stages, key };
});
assert.equal(new Set(Object.values(ids)).size, Object.keys(ids).length);
writeFileSync(file("blind.json"), JSON.stringify(ids));
writeFileSync(
  file("stages.json"),
  JSON.stringify(stats.sort((a, b) => a.index - b.index)),
);
for (const b of SCENARIOS) {
  const passing = stats
    .filter((r) => r.brief === b.name && r.assertions)
    .map((r) => r.key)
    .sort();
  writeFileSync(
    join(folder, b.name + ".txt"),
    [b.prompt, ...passing].join("\n") + "\n",
  );
}
console.log(
  rows.length,
  stats.filter((s) => s.schema).length,
  stats.filter((s) => s.assertions).length,
);
for (const f of formats) {
  const s = stats.filter((r) => r.format === f);
  console.log(
    f,
    s.length,
    s.filter((r) => r.schema).length,
    s.filter((r) => r.assertions).length,
    Array.from(new Set(s.flatMap((r) => r.issues)), (k) => [
      k,
      s.filter((r) => r.issues.includes(k)).length,
    ])
      .sort((a, b) => Number(b[1]) - Number(a[1]))
      .slice(0, 6),
  );
}
