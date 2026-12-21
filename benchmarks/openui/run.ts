import {
  readFileSync,
  writeFileSync,
  appendFileSync,
  mkdirSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { getEncoding } from "js-tiktoken";
import assert from "node:assert/strict";
import {
  SCENARIOS,
  formats as original,
  allFormats,
  systems as defaults,
  preflight,
  user,
} from "./catalog";
import { loadEnv, readConfig } from "../../apps/demo/src/server/config";
import { sendRequest, type Usage } from "../../packages/react/src/server/model";
import pkg from "../../package.json";
import suite from "../package.json";
import {
  sdkVariants,
  variants,
  variantPrompts,
  renderer,
  type Arm,
} from "./variants";
import { promptFor } from "../../packages/react/src/server/prompt";
import { everydayBriefs } from "../everyday/questions";
import { everydayArms, everydayPrompts, validatePlan } from "../everyday/plan";
import { dailyBriefs } from "./daily";
preflight();
const everyday = process.argv.includes("--everyday");
if (everyday)
  assert.ok(
    process.argv
      .slice(2)
      .every(
        (x) =>
          x === "--everyday" || x === "--live" || x.startsWith("--resume="),
      ),
    "Select the everyday study separately",
  );
const daily = process.argv.includes("--daily");
if (daily)
  assert.ok(
    process.argv
      .slice(2)
      .every(
        (arg) =>
          arg === "--daily" || arg === "--live" || arg.startsWith("--resume="),
      ),
    "Select the daily study separately",
  );
const questions = everyday ? everydayBriefs : daily ? dailyBriefs : SCENARIOS;
const mixed = process.argv.includes("--mixed");
if (mixed)
  assert.ok(!process.argv.includes("--prompt-c"), "Select a single prompt");
const cOnly = process.argv.includes("--prompt-c");
const sdkStudy = mixed || cOnly || process.argv.includes("--sdk");
if (cOnly || mixed) assert.ok(!process.argv.includes("--sdk"));
const study =
  everyday || daily || sdkStudy || process.argv.includes("--variants");
assert.ok(
  !(sdkStudy && process.argv.includes("--variants")),
  "Select one study",
);
if (study)
  assert.ok(
    !process.argv.includes("--five") && !process.argv.includes("--single"),
    "Run the display study separately",
  );
const five = process.argv.includes("--five");
const formats: readonly Arm[] = everyday
  ? everydayArms
  : daily
    ? ["display"]
    : cOnly || mixed
      ? ["sdk-minimal"]
      : sdkStudy
        ? sdkVariants
        : study
          ? variants
          : five
            ? allFormats
            : original;
const available: Record<string, string> = everyday
  ? everydayPrompts()
  : daily
    ? { display: promptFor({ mode: "display" }) }
    : mixed
      ? { "sdk-minimal": promptFor({ mode: "display" }) }
      : study
        ? variantPrompts()
        : defaults;
const systems = Object.fromEntries(formats.map((f) => [f, available[f]]));

const model = "gpt-6-luna",
  reasoning_effort = "none",
  temperature = 0.7,
  max_completion_tokens = 16384;
const encoder = getEncoding("o200k_base");
const tokens = (s: string) => encoder.encode(s, [], []).length;
const systemTokens = Object.fromEntries(
  formats.map((f) => [f, tokens(systems[f])]),
);
const repeats = process.argv.includes("--single") ? 1 : 4;
const plan = Array.from({ length: repeats }, (_, i) =>
  Array.from({ length: questions.length }, (_, j) => {
    const position = (j * 17 + i * 11) % questions.length;
    const b = questions[position];
    return formats.map((_, k) => ({
      brief: b.name,
      band: b.band,
      // With two arms the odd task rotation already reverses their order each round.
      format: everyday
        ? formats[(position + i + k) % formats.length]
        : formats[(j + (sdkStudy ? 0 : i) + k) % formats.length],
      repeat: i + 1,
    }));
  }),
).flat(2);
assert.equal(plan.length, repeats * questions.length * formats.length);
for (const arg of process.argv.slice(2))
  if (
    ![
      "--live",
      "--single",
      "--five",
      "--variants",
      "--sdk",
      "--prompt-c",
      "--mixed",
      "--daily",
      "--everyday",
    ].includes(arg) &&
    !arg.startsWith("--resume=")
  )
    throw Error("Unexpected option " + arg);
if (cOnly || mixed) {
  assert.equal(plan.length, 184);
  assert.equal(new Set(plan.map((t) => t.brief + "-" + t.repeat)).size, 184);
  assert.equal(formats.length, 1);
}
if (everyday) validatePlan(plan, formats);
if (daily) {
  assert.equal(plan.length, 60);
  assert.equal(new Set(plan.map((p) => p.brief + p.repeat)).size, 60);
}
const live = process.argv.includes("--live");
const resume = process.argv.find((x) => x.startsWith("--resume="))?.slice(9);
if (resume && !/^[\dTZ-]+$/.test(resume)) throw Error("Invalid ID");
const dir = join(
  "output/openui",
  live
    ? (resume ?? new Date().toISOString().replace(/[:.]/g, "-"))
    : everyday
      ? "preview-everyday"
      : daily
        ? "preview-daily"
        : mixed
          ? "preview-mixed"
          : cOnly
            ? "preview-c"
            : sdkStudy
              ? "preview-sdk"
              : study
                ? "preview-variants"
                : five
                  ? "preview-five"
                  : repeats === 1
                    ? "preview-single"
                    : "preview",
);
const file = (f: string) => join(dir, f);
const manifest = {
  ...(mixed ? { arm: "Mixed" } : cOnly ? { arm: "C" } : {}),
  ...(study
    ? {
        experiment: everyday
          ? "everyday-display"
          : daily
            ? "daily-routing"
            : "display-prompts",
        renderer: "display",
      }
    : {}),
  model,
  temperature,
  reasoning_effort,
  max_completion_tokens,
  systemTokens,
  systems,
  plan,
  questions: questions.map((b) => ({
    ...b,
    jsonUser: study ? b.prompt : user("json-render", b),
  })),
  versions: five || study ? suite.dependencies : pkg.devDependencies,
};
console.log(dir, systemTokens);
if (resume)
  assert.deepEqual(
    JSON.parse(readFileSync(file("manifest.json"), "utf8")),
    manifest,
  );
else {
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    file("manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    { flag: live ? "wx" : "w" },
  );
  for (const f of formats) writeFileSync(file(f + ".txt"), systems[f]);
}
const indices = (name: string): Set<number> =>
  new Set(
    existsSync(file(name))
      ? readFileSync(file(name), "utf8")
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((s) => JSON.parse(s).index)
      : [],
  );
const started = indices("started.jsonl"),
  finished = indices("outputs.jsonl");
const ledger = (name: string, r: unknown) =>
  appendFileSync(file(name), JSON.stringify(r) + "\n");
let cursor = 0,
  stopped = false,
  next = 0,
  cooldown = 0,
  gap = 290,
  errors = 0,
  rate = 0;
if (live) loadEnv();
const config = readConfig();
async function worker(probe = false) {
  while (!stopped && cursor < plan.length) {
    const index = cursor++;
    if (started.has(index)) continue;
    const task = plan[index],
      brief = questions.find((b) => b.name === task.brief)!;
    const request = {
      model,
      max_completion_tokens,
      reasoning_effort,
      temperature,
      stream: true as const,
      messages: [
        { role: "system" as const, content: systems[task.format] },
        { role: "user" as const, content: user(renderer(task.format), brief) },
      ],
    };
    while (!stopped && Math.max(next, cooldown) > Date.now())
      await sleep(Math.max(next, cooldown) - Date.now());
    if (stopped) return;
    next = Date.now() + gap;
    const time = new Date().toISOString();
    ledger("started.jsonl", { index, time });
    started.add(index);
    const usage: Usage = {};
    let source = "",
      firstMs: number | null = null,
      problem = "";
    const t = performance.now();
    try {
      for await (const chunk of sendRequest(
        config,
        request,
        AbortSignal.timeout(240000),
        usage,
      )) {
        if (chunk) firstMs ??= Math.round(performance.now() - t);
        source += chunk;
        if (source.length > 250000) throw Error("limit");
      }
    } catch (e) {
      const code = (e as Error).message.match(/HTTP (\d{3})/)?.[1];
      problem = code
        ? "http-" + code
        : (e as Error).name === "TimeoutError"
          ? "timeout"
          : "transport";
      if (code === "429") {
        cooldown = Date.now() + 35000;
        gap = Math.min(5000, gap * 2);
        if (++rate >= 4 || study) stopped = true;
      } else if (code?.startsWith("4")) stopped = true;
    }
    const totalMs = Math.round(performance.now() - t);
    if (problem) {
      console.log(index, problem);
      if (++errors >= 4) stopped = true;
    } else errors = 0;
    if (!problem && usage.finish_reason !== "stop")
      problem = usage.finish_reason === "length" ? "truncated" : "incomplete";
    if (!problem && !source.trim()) problem = "empty";
    ledger("outputs.jsonl", {
      index,
      ...task,
      time,
      firstMs,
      totalMs,
      ...usage,
      problem,
      visibleEstimate: tokens(source),
      source,
    });
    finished.add(index);
    if (finished.size % 12 === 0 || finished.size < 4)
      console.log(
        new Date().toISOString(),
        finished.size,
        "/" + plan.length,
        index,
        usage.prompt_tokens,
        usage.completion_tokens,
        firstMs,
        totalMs,
        problem,
      );
    if (probe) return;
  }
}
if (live) {
  if (!config.key || config.model !== model)
    throw Error("Configure GPT-6 Luna");
  if (!started.size || study) await worker(true);
  await Promise.all(Array.from({ length: 10 }, () => worker()));
  console.log("Started", started.size, "Completed", finished.size);
  if (finished.size !== plan.length) process.exitCode = 1;
}
