import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { getEncoding } from "js-tiktoken";
import { loadEnv, readConfig } from "../apps/demo/src/server/config";
import { sendRequest, type Usage } from "../packages/react/src/server/model";
import { formats, fixture } from "./comparison";
import { groups, budget, systems } from "./prompt-cases";
import { grade } from "./prompt-grading";
import { orderedCases } from "./reliability-cases";
import pkg from "../package.json";

const model = "gpt-6-luna",
  max_completion_tokens = 1024,
  concurrency = 6;
const encoder = getEncoding("o200k_base");
const tokens = (s: string) => encoder.encode(s, [], []).length;
const variants = groups.flatMap((group) =>
  formats.map((format) => ({ group, format })),
);
const plan = orderedCases.flatMap(({ id }, i) =>
  variants.map((_, j) => ({ id, ...variants[(i + j) % variants.length] })),
);
assert.equal(plan.length, 600);
assert.equal(new Set(orderedCases.map((t) => t.user)).size, 100);
for (const format of formats) {
  assert.equal(tokens(systems.budget[format]), budget);
  for (const t of orderedCases)
    assert.ok(grade(format, fixture(format, t.task), t.task).pass);
}
const manifest = {
  displayScoring: "rendered",
  model,
  max_completion_tokens,
  concurrency,
  encoding: "o200k_base",
  versions: pkg.devDependencies,
  cases: orderedCases,
  systems,
  plan,
};
const live = process.argv.includes("--live");
const resume = process.argv.find((a) => a.startsWith("--resume="))?.slice(9);
if (resume && !/^[\dTZ-]+$/.test(resume)) throw Error("Invalid run ID");
const dir = join(
  "output",
  "reliability",
  live ? (resume ?? new Date().toISOString().replace(/[:.]/g, "-")) : "preview",
);
console.log(dir);
const file = (name: string) => join(dir, name);
if (resume) {
  assert.ok(live);
  assert.deepEqual(
    JSON.parse(readFileSync(file("manifest.json"), "utf8")),
    JSON.parse(JSON.stringify(manifest)),
  );
} else {
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    file("manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    { flag: live ? "wx" : "w" },
  );
}
const records = file("records.jsonl");
const launches = file("started.jsonl");
const readIndices = (path: string): Set<number> =>
  new Set(
    existsSync(path)
      ? readFileSync(path, "utf8")
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((s) => JSON.parse(s).index)
      : [],
  );
const started = readIndices(launches);
const finished = readIndices(records);
let cursor = 0,
  stopped = false,
  cooldown = 0,
  interval = 320,
  nextStart = 0,
  throttled = 0,
  consecutiveErrors = 0;
const config = live ? (loadEnv(), readConfig()) : null;
async function worker() {
  if (!config) return;
  while (!stopped && cursor < plan.length) {
    const index = cursor++;
    if (started.has(index)) continue;
    const { id, format, group } = plan[index];
    const task = orderedCases.find((t) => t.id === id)!;
    const system = systems[group][format];
    const request = {
      model,
      stream: true as const,
      max_completion_tokens,
      messages: [
        { role: "system" as const, content: system },
        { role: "user" as const, content: task.user },
      ],
    };
    while (!stopped && Math.max(nextStart, cooldown) > Date.now())
      await sleep(Math.max(nextStart, cooldown) - Date.now());
    if (stopped) return;
    nextStart = Date.now() + interval;
    const time = new Date().toISOString();
    appendFileSync(launches, JSON.stringify({ index, time }) + "\n");
    started.add(index);
    const usage: Usage = {};
    let source = "",
      firstMs: number | null = null,
      problem = "";
    const now = performance.now();
    try {
      for await (const chunk of sendRequest(
        config,
        request,
        AbortSignal.timeout(90000),
        usage,
      )) {
        if (chunk) firstMs ??= Math.round(performance.now() - now);
        source += chunk;
        if (source.length > 80000) throw Error("too long");
      }
    } catch (error) {
      const code = (error as Error).message.match(/HTTP (\d{3})/)?.[1];
      problem = code
        ? "http-" + code
        : (error as Error).name === "TimeoutError"
          ? "timeout"
          : "transport";
      if (code === "429") {
        cooldown = Date.now() + 30000;
        interval = Math.min(5000, interval * 2);
        if (++throttled >= 5) stopped = true;
      } else if (code?.startsWith("4")) stopped = true;
    }
    const totalMs = Math.round(performance.now() - now);
    if (problem) {
      console.log(index, id, group, format, problem);
      if (++consecutiveErrors >= 6) stopped = true;
    } else consecutiveErrors = 0;
    if (!problem && usage.finish_reason !== "stop")
      problem = usage.finish_reason === "length" ? "truncated" : "incomplete";
    if (!problem && !source.trim()) problem = "empty";
    const score = problem
      ? { pass: false, strict: false, reason: problem }
      : grade(format, source, task.task);
    const row = {
      index,
      time,
      id,
      format,
      group,
      task: task.task.title,
      size: task.size,
      button: !!task.task.button,
      firstMs,
      totalMs,
      ...usage,
      systemEstimate: tokens(system),
      visibleEstimate: tokens(source),
      ...score,
      source,
    };
    appendFileSync(records, JSON.stringify(row) + "\n");
    finished.add(index);
    if (finished.size % 20 === 0)
      console.log(new Date().toISOString(), finished.size, "/600");
  }
}
if (live) {
  if (!config?.key || config.model !== model)
    throw Error("请配置 GPT-6 Luna 和模型密钥");
  await Promise.all(Array.from({ length: concurrency }, worker));
  console.log("Started", started.size, "completed", finished.size);
  if (finished.size !== plan.length) process.exitCode = 1;
} else console.log("Preflight passed. No network requests.");
