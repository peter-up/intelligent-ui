import { type Trial, writeSummary } from "./prompt-results";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getEncoding } from "js-tiktoken";
import { loadEnv, readConfig } from "../apps/demo/src/server/config";
import { sendRequest, type Usage } from "../packages/react/src/server/model";
import { formats, question, reports, fixture } from "./comparison";
import { budget, groups, schedule, systems } from "./prompt-cases";
import { grade } from "./prompt-grading";
import pkg from "../package.json";

const model = "gpt-6-luna",
  encoding = "o200k_base",
  max_completion_tokens = 1024;
const live = process.argv.includes("--live");
const encoder = getEncoding(encoding);
const count = (text: string) => encoder.encode(text, [], []).length;
const started = new Date().toISOString();
const dir = join(
  "output",
  "prompt-bench",
  live ? started.replace(/[:.]/g, "-") : "preview",
);
mkdirSync(dir, { recursive: true });
console.log(dir);
for (const format of formats) {
  assert.equal(
    count(systems.budget[format]),
    budget,
    format + " prompt budget",
  );
  for (const group of groups) {
    const text = systems[group][format];
    console.log(group, format, count(text));
    writeFileSync(join(dir, group + "-" + format + ".txt"), text);
  }
  for (const report of reports)
    assert.ok(grade(format, fixture(format, report), report).pass);
}

const rows: Trial[] = [];
const versions = {
  node: process.version,
  mdocui: pkg.devDependencies["@mdocui/core"],
  jsonRender: pkg.devDependencies["@json-render/core"],
  reactSchema: pkg.devDependencies["@json-render/react"],
};
const save = () =>
  writeFileSync(
    join(dir, "results.json"),
    JSON.stringify(
      {
        model,
        started,
        versions,
        encoding,
        budget,
        max_completion_tokens,
        questions: reports.map(question),
        rows,
      },
      null,
      2,
    ) + "\n",
  );
if (live) {
  loadEnv();
  const config = readConfig();
  if (!config.key || config.model !== model)
    throw Error("请配置 GPT-6 Luna 和模型密钥");
  for (const { group, format, task } of schedule()) {
    const system = systems[group][format];
    const request = {
      model,
      stream: true as const,
      max_completion_tokens,
      messages: [
        { role: "system" as const, content: system },
        { role: "user" as const, content: question(task) },
      ],
    };
    const usage: Usage = {};
    let firstMs: number | null = null,
      source = "";
    const start = performance.now();
    for await (const chunk of sendRequest(
      config,
      request,
      AbortSignal.timeout(90000),
      usage,
    )) {
      if (chunk) firstMs ??= Math.round(performance.now() - start);
      source += chunk;
      if (source.length > 80000) throw Error("生成超出长度限制");
    }
    const totalMs = Math.round(performance.now() - start);
    // Only these fixed, synthetic questions are run. Keep raw completions local for audit.
    writeFileSync(
      join(
        dir,
        group + "-" + format + "-" + reports.indexOf(task) + ".out.txt",
      ),
      source,
    );
    const row = {
      group,
      format,
      task: task.title,
      systemEstimate: count(system),
      visibleEstimate: count(source),
      ...usage,
      firstMs,
      totalMs,
      ...grade(format, source, task),
    };
    rows.push(row);
    save();
    console.log(
      rows.length,
      group,
      format,
      task.title,
      row.pass ? "pass" : row.reason,
      usage.prompt_tokens,
      usage.completion_tokens,
      firstMs,
      totalMs,
    );
    if (usage.prompt_tokens == null || usage.completion_tokens == null)
      throw Error("缺少实际 Token 用量，停止后续请求");
  }
  writeSummary(dir, rows);
}
