// Offline assembly. Preserve the original text, timestamps and provider usage.
// No provider client or credentials are needed in this process.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { abcArms, mixedArms } from "./variants";
import type { Raw } from "./review";

const id = process.argv[2];
assert.match(id ?? "", /^\d[\dTZ-]+$/);
const partial = process.argv.includes("--partial");
const base = join("output/openui", id);
const mixed = process.argv.includes("--mixed");
const folder = join(mixed ? "output/mixed-study/runs" : "output/abc/runs", id);
mkdirSync(folder, { recursive: true });
const json = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const save = (file: string, value: unknown) =>
  writeFileSync(join(folder, file), JSON.stringify(value, null, 2) + "\n");
const lines = (s: string) =>
  s
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((x) => JSON.parse(x));
const c = json(join(base, "manifest.json"));
assert.equal(c.arm, mixed ? "Mixed" : "C");
assert.equal(c.plan.length, 184);
assert.equal(c.questions.length, 46);
const systems: Record<string, string> = {},
  systemTokens: Record<string, number> = {},
  sources: Record<string, string> = {};
const results: Raw[] = [];
const plan: unknown[] = [];
const saved = new Map<number, object>();
const read = (name: string) => readFileSync(join(base, name), "utf8");
for (const [j, arm] of (mixed ? mixedArms : abcArms).entries()) {
  const fresh = arm === "c" || arm === "mixed";
  const file = j === 0 ? "sdk" : "sdk-v2";
  const archive = fresh
    ? {
        id,
        files: {
          "manifest.json": read("manifest.json"),
          "outputs.jsonl": read("outputs.jsonl"),
          "started.jsonl": read("started.jsonl"),
        },
      }
    : JSON.parse(
        gunzipSync(
          readFileSync("benchmarks/archive/" + file + ".json.gz"),
        ).toString(),
      );
  const files = archive.files;
  const m = JSON.parse(files["manifest.json"]);
  for (const k of [
    "questions",
    "temperature",
    "reasoning_effort",
    "max_completion_tokens",
    "model",
  ])
    assert.deepEqual(m[k], c[k]);
  const key = "sdk-minimal";
  assert.deepEqual(
    m.plan.filter((r: Raw) => r.format === key),
    c.plan,
  );
  sources[arm] = archive.id;
  systems[arm] = m.systems[key];
  systemTokens[arm] = m.systemTokens[key];
  const starts = new Map(
    lines(files["started.jsonl"]).map((x) => [x.index, x.time]),
  );
  const rows = lines(files["outputs.jsonl"]).filter(
    (r: Raw) => r.format === key,
  );
  if (!fresh || !partial) assert.equal(rows.length, 184);
  const byTask = new Map<string, Raw>(
    rows.map((x: Raw) => [x.brief + "/" + x.repeat, x]),
  );
  assert.equal(byTask.size, rows.length);
  const ids = fresh ? {} : JSON.parse(files["blind.json"]);
  const reviews = new Map(
    lines(files["rendered/decisions.jsonl"] ?? "").map((v) => [v.key, v]),
  );
  if (!j)
    for (const r of json("benchmarks/archive/sdk-review.json").reviews)
      reviews.set(r.key, r);
  for (const task of c.plan) {
    const index = plan.length;
    plan.push({ ...task, format: arm });
    const row = byTask.get(task.brief + "/" + task.repeat);
    if (!row) {
      assert.ok(partial && fresh);
      continue;
    }
    assert.equal(starts.get(row.index), row.time);
    assert.deepEqual(m.plan[row.index], task);
    results.push({ ...row, index, format: arm, sourceIndex: row.index } as Raw);
    const prior = reviews.get(ids[row.index]);
    if (prior)
      saved.set(index, {
        brief: prior.brief,
        pass: prior.pass,
        note: prior.note,
      });
  }
}
const blindFile = join(folder, "blind.json");
const blind: Record<number, string> = existsSync(blindFile)
  ? json(blindFile)
  : {};
const used = new Set(Object.values(blind).map((x) => x.slice(0, 5)));
for (let i = 0; i < plan.length; i++)
  if (!blind[i]) {
    let key;
    do {
      key = randomUUID().replaceAll("-", "").slice(0, 10);
    } while (used.has(key.slice(0, 5)));
    blind[i] = key;
    used.add(key.slice(0, 5));
  }
save("blind.json", blind);
save(
  "control-reviews.json",
  Object.fromEntries([...saved].map(([i, v]) => [blind[i], v])),
);
const { arm: _, ...common } = c;
save("manifest.json", {
  ...common,
  experiment: mixed ? "mixed-display" : "prompt-abc",
  systems,
  systemTokens,
  plan,
  sources,
});
for (const [name, data] of Object.entries({
  "outputs.jsonl": results,
  "started.jsonl": results.map(({ index, time }) => ({ index, time })),
})) {
  writeFileSync(
    join(folder, name),
    data.map((x) => JSON.stringify(x)).join("\n") + "\n",
  );
}
console.log("Matched answers", results.length, "/ " + plan.length, sources);
