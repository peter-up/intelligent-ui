// Counterfactual only. Do not overwrite or rescore the primary A2UI responses.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { isValidUax31Identifier } from "@a2ui/web_core/v1_0";
import { standardSlots } from "@intelligent-ui/react/protocol";
import { a2Messages, parseA2 } from "./native";
import type { Raw } from "./review";
import type { RenderCheck } from "./visual";

const run = process.argv[2];
if (!run || !/^\d[\dTZ-]+$/.test(run)) throw Error("Provide run ID");
const original = join(process.env.IUI_REPLAY_ROOT ?? "output/openui", run);
const root = "output/a2ui-id-only",
  out = join(root, run);
mkdirSync(out, { recursive: true });
const read = (file: string) => readFileSync(join(original, file), "utf8");
const rows: Raw[] = read("outputs.jsonl")
  .trim()
  .split("\n")
  .map((x) => JSON.parse(x))
  .filter((r) => r.format === "a2ui");
const changed: Raw[] = [];
for (const row of rows) {
  try {
    parseA2(row.source);
    continue;
  } catch (e) {
    if ((e as Error).message !== "a2ui-invalid-id") continue;
  }
  const messages = a2Messages(row.source);
  const nodes = messages.flatMap((m) => m.updateComponents?.components ?? []);
  const used = new Set(nodes.map((n) => n.id));
  const rewrite = new Map<string, string>();
  for (const { id } of nodes)
    if (
      typeof id === "string" &&
      !isValidUax31Identifier(id) &&
      !rewrite.has(id)
    ) {
      let replacement = "node" + rewrite.size;
      while (used.has(replacement)) replacement += "_";
      rewrite.set(id, replacement);
      used.add(replacement);
    }
  const remap = (id: string) => rewrite.get(id) ?? id;
  for (const n of nodes) {
    n.id = remap(n.id);
    for (const [field] of standardSlots(n.component)) {
      const value = n[field];
      if (value != null)
        n[field] = Array.isArray(value) ? value.map(remap) : remap(value);
    }
  }
  if (rewrite.size)
    changed.push({
      ...row,
      source: messages.map((m) => JSON.stringify(m)).join("\n"),
    });
}
if (!changed.length) throw Error("No ID validation errors in this run");
writeFileSync(join(out, "manifest.json"), read("manifest.json"));
writeFileSync(
  join(out, "outputs.jsonl"),
  changed.map((x) => JSON.stringify(x)).join("\n") + "\n",
);
execFileSync(
  process.execPath,
  [
    "node_modules/tsx/dist/cli.mjs",
    "benchmarks/openui/visual.ts",
    run,
    "--partial",
  ],
  {
    stdio: "inherit",
    env: { ...process.env, OPENAI_API_KEY: "", IUI_REPLAY_ROOT: root },
  },
);
function passes(folder: string, index: number) {
  return [1100, 390].every((width) => {
    const c: RenderCheck = JSON.parse(
      readFileSync(
        join(folder, "rendered", index + "-" + width + ".json"),
        "utf8",
      ),
    );
    return c.issues.length === 0 && (!c.tested || c.clicked);
  });
}
const transitions = changed.map((r) => ({
  index: r.index,
  brief: r.brief,
  before: passes(original, r.index),
  after: passes(out, r.index),
}));
const before = rows.filter((r) => passes(original, r.index)).length;
const gain = transitions.filter((t) => !t.before && t.after).length;
const lost = transitions.filter((t) => t.before && !t.after).length;
const summary = {
  run,
  n: rows.length,
  affected: changed.length,
  browserBefore: before,
  gain,
  lost,
  browserAfter: before + gain - lost,
};
writeFileSync(
  join(out, "sensitivity.json"),
  JSON.stringify({ ...summary, transitions }, null, 2),
);
console.log(summary);
