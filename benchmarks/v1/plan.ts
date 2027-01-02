import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { getEncoding } from "js-tiktoken";
import { promptFor } from "@intelligent-ui/react/server";
import {
  allFormats,
  systems,
  mdocPromptV1,
  SCENARIOS,
  names,
  type Format,
} from "../openui/catalog";
import { everydayBriefs } from "../everyday/questions";
import { evidence } from "../openui/evidence";
import pkg from "../package.json";

export const groups = ["ui", "everyday"] as const;
export type Group = (typeof groups)[number];
export const questions = [...SCENARIOS, ...everydayBriefs];
export const questionMap = new Map(questions.map((q) => [q.name, q]));
export const track = (name: string): Group =>
  questionMap.get(name)?.axis === "daily" ||
  questionMap.get(name)?.axis === "everyday"
    ? "everyday"
    : "ui";
export const hash = (s: Buffer | string) =>
  createHash("sha256").update(s).digest("hex");
export const frozenFiles = [
  ...readdirSync("packages/react/src", { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(?:ts|tsx|css)$/.test(f))
    .sort()
    .map((f) => "packages/react/src/" + f),
  "benchmarks/v1/protocol.ts",
  "benchmarks/openui/browser.html",
  "benchmarks/v1/plan.ts",
  "benchmarks/v1/generate.ts",
  "benchmarks/v1/policy.md",
  "benchmarks/v1/check.ts",
  "benchmarks/openui/catalog.ts",
  "benchmarks/openui/extended.ts",
  "benchmarks/openui/browser.tsx",
  "benchmarks/openui/native.tsx",
  "benchmarks/openui/visual.ts",
  "benchmarks/openui/score.ts",
  "benchmarks/openui/evidence.ts",
  "benchmarks/everyday/questions.ts",
  "benchmarks/everyday/probes.ts",
  "third_party/generative-ui-bench/briefs/briefs.ts",
  "third_party/generative-ui-bench/catalog/public-catalog.json",
  "package-lock.json",
];
export function prompts(typed = false): Record<Format, string> {
  const p = {
    ...systems,
    display: promptFor({
      mode: "display",
      displayTemplate: typed ? "typed" : "mixed",
    }),
    mdocui: mdocPromptV1(),
    a2ui: systems.a2ui.replace(
      "The Card root",
      "IDs and their references must be valid UAX #31 identifiers. Use only ASCII letters, digits and underscores, starting with a letter, for example root, chart_1, row2. No hyphens, spaces or periods in IDs. The Card root",
    ),
  };
  assert.match(p.a2ui, /UAX #31/);
  assert.equal(
    p.display,
    readFileSync(
      typed
        ? "prompts/generated-display-typed.txt"
        : "prompts/generated-display.txt",
      "utf8",
    ).trim(),
  );
  for (const f of allFormats) {
    assert.doesNotMatch(p[f], /\p{Script=Han}/u);
    for (const name of names)
      assert.match(
        p[f],
        new RegExp("\\b" + name + "\\b"),
        f + " lacks " + name,
      );
  }
  return p;
}
export function buildPlan() {
  assert.equal(questionMap.size, 66);
  assert.equal(names.length, 70);
  for (const b of SCENARIOS)
    assert.equal(b.reqs, evidence[b.name.split("-")[1]].length);
  for (const q of questions) assert.doesNotMatch(q.prompt, /\p{Script=Han}/u);
  const formats = allFormats;
  const plan = Array.from({ length: 4 }, (_, i) =>
    Array.from({ length: questions.length }, (_, j) => {
      const pos = (j * 17 + i * 11) % questions.length;
      const q = questions[pos];
      return formats.map((_, k) => ({
        brief: q.name,
        band: q.band,
        format: formats[(pos + i + k) % formats.length],
        repeat: i + 1,
      }));
    }),
  ).flat(2);
  assert.equal(plan.length, 1320);
  assert.equal(
    new Set(plan.map((t) => [t.brief, t.format, t.repeat].join("/"))).size,
    1320,
  );
  assert.equal(plan.filter((r) => track(r.brief) === "ui").length, 920);
  return plan;
}
export function manifest(typed = false) {
  const available = prompts(typed),
    encoder = getEncoding("o200k_base");
  const formats: readonly Format[] = typed ? ["display"] : allFormats;
  const systems = Object.fromEntries(formats.map((f) => [f, available[f]]));
  const systemTokens = Object.fromEntries(
    formats.map((f) => [f, encoder.encode(systems[f]).length]),
  );
  if (!typed) assert.equal(systemTokens.display, 1059);
  const plan = buildPlan().filter((t) => !typed || t.format === "display");
  if (typed) {
    assert.equal(plan.length, 264);
    assert.match(
      systems.display,
      /Series\(category:string,values:number\[\]\)/,
    );
    assert.doesNotMatch(systems.display, /:(array|unknown)\b/);
  }
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8")).packages;
  // The Display-only study retains its frozen dependency list.
  const dependencies = Object.keys(pkg.dependencies).filter(
    (k) => !typed || !["mdocui-core-013", "mdocui-react-013"].includes(k),
  );
  const versions = Object.fromEntries(
    dependencies.map((k) => {
      return [
        k,
        lock["benchmarks/node_modules/" + k]?.version ??
          lock["node_modules/" + k]?.version ??
          pkg.dependencies[k as keyof typeof pkg.dependencies],
      ];
    }),
  );
  return {
    experiment: typed ? "display-types" : "benchmark-v1",
    version: "1.0",
    ...(!typed && { mdocuiRenderer: "0.13.0" }),
    model: "gpt-6-luna",
    temperature: 0.7,
    reasoning_effort: "none",
    max_completion_tokens: 16384,
    concurrency: 16,
    gapMs: 220,
    systems,
    systemTokens,
    questions,
    plan,
    versions,
    names,
    freeze: Object.fromEntries(
      frozenFiles.map((f) => [f, hash(readFileSync(f))]),
    ),
  };
}
