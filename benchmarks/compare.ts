import { DisplayParser } from "@intelligent-ui/react/display";
import { getEncoding } from "js-tiktoken";
import { writeFileSync, mkdirSync } from "node:fs";
import {
  compare,
  fixture,
  formats,
  reports,
  instructions,
  question,
  type Report,
} from "./comparison";
import { readConfig, loadEnv } from "../apps/demo/src/server/config";
import { sendRequest, type Usage } from "../packages/react/src/server/model";
import { cpus } from "node:os";
import pkg from "../package.json";

const live = process.argv.includes("--live");
const encoding = getEncoding("o200k_base");
const tokens = (s: string) => encoding.encode(s).length;
const path = "output/compare" + (live ? "-live" : "") + ".json";
mkdirSync("output", { recursive: true });
const versions = {
  node: process.version,
  cpu: cpus()[0].model,
  encoding: "o200k_base",
  mdocui: pkg.devDependencies["@mdocui/core"],
  jsonRender: pkg.devDependencies["@json-render/core"],
};
function save(rows: unknown[], baseline?: unknown[]) {
  writeFileSync(
    path,
    JSON.stringify({ versions, live, rows, baseline }, null, 2) + "\n",
  );
}
// Hold the parser, component set and snapshots constant. Rebuild each prefix
// to measure the cost of the previous update strategy on this implementation.
function prefixBaseline(source: string) {
  const times: number[] = [];
  let characters = 0;
  for (let i = 0; i < 35; i++) {
    const start = performance.now();
    let p = new DisplayParser({
      strict: true,
      components: ["card", "stat", "button"],
    });
    characters = 0;
    for (let end = 64; end < source.length + 64; end += 64) {
      const prefix = source.slice(0, end);
      if (end !== 64)
        p = new DisplayParser({
          strict: true,
          components: ["card", "stat", "button"],
        });
      p.write(prefix).snapshot();
      characters += p.stats.characters;
    }
    p.finish();
    if (i >= 5) times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return {
    characters,
    p50ms: +times[14].toFixed(3),
    p95ms: +times[28].toFixed(3),
  };
}
function offline() {
  const rows: {
    format: string;
    task: string;
    bytes: number;
    tokens: number;
    p50ms: number;
    p95ms: number;
    passed: number;
    total: number;
  }[] = [];
  const cases: Report[] = [
    ...reports,
    ...[50, 250].map((size) => ({
      title: "长列表" + size,
      rows: Array.from({ length: size }, (_, i): [string, string] => [
        "指标" + i,
        String(1000 + i),
      ]),
    })),
  ];
  for (const report of cases) {
    for (const format of formats) {
      const source = fixture(format, report);
      const sizes = [1, 7, 64, 257];
      const passed = sizes.filter(
        (n) => compare(format, source, report, n).pass,
      ).length;
      const timings: number[] = [];
      for (let i = 0; i < 35; i++) {
        const { elapsed, pass } = compare(format, source, report, 64);
        if (!pass) throw Error("结果不一致 " + format);
        if (i >= 5) timings.push(elapsed);
      }
      timings.sort((a, b) => a - b);
      const ms = (q: number) =>
        +timings[Math.ceil(q * timings.length) - 1].toFixed(3);
      rows.push({
        format,
        task: report.title,
        bytes: Buffer.byteLength(source),
        tokens: tokens(source),
        p50ms: ms(0.5),
        p95ms: ms(0.95),
        passed,
        total: sizes.length,
      });
    }
  }
  const baseline = cases
    .filter((t) => t.rows.length >= 50)
    .map((task) => {
      const source = fixture("display", task);
      const prefix = prefixBaseline(source);
      const measured = rows.find(
        (x) => x.format === "display" && x.task === task.title,
      )!;
      return {
        task: task.title,
        characters: source.length,
        fullPrefixCharacters: prefix.characters,
        p50ms: measured.p50ms,
        fullPrefixP50ms: prefix.p50ms,
        fullPrefixP95ms: prefix.p95ms,
      };
    });
  console.table(rows);
  console.table(baseline);
  save(rows, baseline);
  if (rows.some((x) => x.passed !== x.total)) process.exitCode = 1;
}
async function runLive() {
  loadEnv();
  const config = readConfig();
  if (!config.key) throw Error("请配置模型密钥");
  const rows = [];
  // Rotate the order per task. One attempt per format, no automatic retries.
  for (const [i, task] of reports.entries()) {
    for (let j = 0; j < formats.length; j++) {
      const format = formats[(i + j) % formats.length];
      const system = instructions(format),
        user = question(task);
      const request = {
        model: config.model,
        stream: true as const,
        messages: [
          { role: "system" as const, content: system },
          { role: "user" as const, content: user },
        ],
        max_completion_tokens: 1024,
      };
      const usage: Usage = {};
      const start = performance.now();
      let firstMs: number | undefined,
        source = "",
        status = "transport";
      try {
        for await (const chunk of sendRequest(
          config,
          request,
          AbortSignal.timeout(90000),
          usage,
        )) {
          if (chunk) firstMs ??= Math.round(performance.now() - start);
          source += chunk;
          if (source.length > 80000) throw Error("too long");
        }
        status = "parse";
        status = compare(format, source, task, 64).pass ? "pass" : "mismatch";
      } catch {
        /* Don't write response bodies, raw prompts or headers to logs. */
      }
      const row = {
        model: config.model,
        format,
        task: task.title,
        status,
        firstMs,
        ms: Math.round(performance.now() - start),
        inputEstimate: tokens(system + user),
        outputEstimate: tokens(source),
        ...usage,
      };
      rows.push(row);
      console.log(format, task.title, status, row.ms, row.outputEstimate);
      save(rows);
      if (status === "transport" && !source)
        throw Error("模型服务未返回内容，已停止计费测试");
    }
  }
  console.table(rows);
}
if (live) await runLive();
else offline();
