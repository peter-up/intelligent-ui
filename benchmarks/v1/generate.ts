import {
  appendFileSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { loadEnv, readConfig } from "../../apps/demo/src/server/config";
import { sendRequest, type Usage } from "../../packages/react/src/server/model";
import { manifest, questionMap, hash } from "./plan";
import { check } from "./check";

const args = process.argv.slice(2);
const live = args.includes("--live");
const typed = args.includes("--display-types");
assert.ok(
  args.every(
    (a) =>
      a === "--live" ||
      a === "--display-types" ||
      /^--resume=[0-9TZ-]+$/.test(a),
  ),
);
const resume = args.find((x) => x.startsWith("--resume="))?.slice(9);
assert.ok(!resume || live);
const m = manifest(typed);
const root = typed ? "output/type-study" : "output/bench-v1";
const id = live
  ? (resume ?? new Date().toISOString().replace(/[:.]/g, "-"))
  : "plan";
const dir = join(root, id);
const encoded = JSON.stringify(m, null, 2) + "\n";
console.log(m.experiment, dir, hash(encoded), m.systemTokens);
if (live) {
  loadEnv();
  const c = readConfig();
  assert.ok(
    c.key && c.model === m.model,
    "Configure GPT-6 Luna before launching the benchmark",
  );
  if (resume)
    assert.equal(
      readFileSync(join(dir, "manifest.json"), "utf8"),
      encoded,
      "Resume only an identical manifest",
    );
}
await check();
mkdirSync(dir, { recursive: true });
if (!resume) {
  writeFileSync(join(dir, "manifest.json"), encoded, {
    flag: live ? "wx" : "w",
  });
  for (const [name, text] of Object.entries(m.systems))
    writeFileSync(join(dir, name + ".txt"), text);
}
if (!live) {
  console.log(
    "Verified",
    m.plan.length,
    "tasks without submitting any requests.",
  );
  process.exit(0);
}
const config = readConfig();
const log = (f: string, row: unknown) =>
  appendFileSync(join(dir, f + ".jsonl"), JSON.stringify(row) + "\n");
function ledger(f: string) {
  const p = join(dir, f + ".jsonl");
  const indices = existsSync(p)
    ? readFileSync(p, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line).index)
    : [];
  assert.equal(indices.length, new Set(indices).size);
  return new Set<number>(indices);
}
const started = ledger("started"),
  finished = ledger("outputs");
for (const i of finished) assert.ok(started.has(i));
let cursor = 0,
  stopped = false,
  next = 0,
  consecutive = 0;
async function worker(probe = false) {
  while (!stopped && cursor < m.plan.length) {
    const index = cursor++;
    if (started.has(index)) continue;
    const t = m.plan[index];
    const q = questionMap.get(t.brief)!;
    const request = {
      model: m.model,
      temperature: m.temperature,
      reasoning_effort: m.reasoning_effort,
      max_completion_tokens: m.max_completion_tokens,
      stream: true as const,
      messages: [
        { role: "system" as const, content: m.systems[t.format] },
        { role: "user" as const, content: q.prompt },
      ],
    };
    const slot = Math.max(next, Date.now());
    next = slot + m.gapMs;
    await wait(Math.max(0, slot - Date.now()));
    if (stopped) return;
    const time = new Date().toISOString();
    log("started", { index, time });
    started.add(index);
    const usage: Usage = {};
    let source = "",
      firstMs: number | null = null,
      problem = "";
    const begin = performance.now();
    try {
      for await (const delta of sendRequest(
        config,
        request,
        AbortSignal.timeout(120000),
        usage,
      )) {
        if (delta) firstMs ??= Math.round(performance.now() - begin);
        source += delta;
        if (source.length > 250000) throw Error("size");
      }
      if (usage.finish_reason !== "stop")
        problem = usage.finish_reason === "length" ? "truncated" : "incomplete";
      if (!source.trim()) problem = "empty";
    } catch (error) {
      const e = error as Error;
      const status = e.message.match(/HTTP (\d{3})/)?.[1];
      problem = status
        ? "http-" + status
        : e.name === "TimeoutError"
          ? "timeout"
          : "transport";
      if (status?.startsWith("4") || probe || ++consecutive >= 4)
        stopped = true;
    }
    if (!problem) consecutive = 0;
    const totalMs = Math.round(performance.now() - begin);
    log("outputs", {
      index,
      ...t,
      time,
      firstMs,
      totalMs,
      ...usage,
      problem,
      source,
    });
    finished.add(index);
    if (problem || finished.size % 25 === 0 || probe)
      console.log(
        new Date().toISOString(),
        finished.size,
        "/" + m.plan.length,
        index,
        t.format,
        problem || "ok",
        usage.prompt_tokens,
        usage.completion_tokens,
        totalMs,
      );
    if (probe) return;
  }
}
await worker(true);
await Promise.all(Array.from({ length: m.concurrency }, () => worker()));
console.log("Started", started.size, "Completed", finished.size);
if (finished.size !== m.plan.length) process.exitCode = 1;
