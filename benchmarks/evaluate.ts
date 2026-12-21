import { visible } from "./evaluation-text";
import { cases } from "./evaluation-cases";
import { mkdirSync, writeFileSync } from "node:fs";
import { getQuickJS } from "quickjs-emscripten";
import { examples } from "../apps/demo/src/server/examples";
import {
  prepareGeneration,
  type Usage,
} from "../packages/react/src/server/model";
import { Compiler, MAX_SOURCE_LENGTH } from "@intelligent-ui/react/compiler";
import { Engine } from "../packages/react/src/runtime/engine";
import type { Child, VNode } from "@intelligent-ui/react/protocol";

import { loadEnv, readConfig } from "../apps/demo/src/server/config";
const live = process.argv.includes("--live");
if (live) loadEnv();
const { IUI_EVAL_MODELS } = process.env;
const config = readConfig();
const models = live
  ? (IUI_EVAL_MODELS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  : ["offline/valid", "offline/static"];
if (live && (!config.key || models.length < 2))
  throw Error("请设置 OPENAI_API_KEY 和至少两个以逗号分隔的 IUI_EVAL_MODELS。");
const wasm = await getQuickJS();
function nodes(t: Child[]): VNode[] {
  return t.flatMap((c) =>
    typeof c === "string" ? [] : [c, ...nodes(c.children)],
  );
}
async function* fixture(id: string, valid: boolean) {
  const text = valid
    ? examples.find((e) => e.id === id)!.source
    : "这是静态回答。";
  for (let i = 0; i < text.length; i += 48) yield text.slice(i, i + 48);
}
const rows = [];
for (const model of models)
  for (const c of cases) {
    const vm = new Engine(wasm),
      compiler = new Compiler(),
      usage: Usage = {};
    const start = performance.now(),
      elapsed = () => Math.round(performance.now() - start);
    let chars = 0,
      firstControlMs: number | null = null,
      skipped = 0,
      diagnostics = 0,
      pass = false,
      error = "";
    try {
      const stream = live
        ? prepareGeneration(
            { ...config, model },
            c.task,
            [],
            [],
            AbortSignal.timeout(90000),
            usage,
          ).chunks
        : fixture(c.id, model === "offline/valid");
      for await (const chunk of stream) {
        chars += chunk.length;
        if (chars > MAX_SOURCE_LENGTH) throw Error("回答过长");
        const program = compiler.push(chunk);
        try {
          const f = vm.run({ type: "install", program });
          if (
            firstControlMs === null &&
            nodes(f.tree).some((n) => n.type === c.type && n.events.onChange)
          )
            firstControlMs = elapsed();
        } catch {
          skipped++;
        }
      }
      const program = compiler.push("", true);
      diagnostics = program.recoveryDiagnostics.length;
      const before = vm.run({ type: "install", program });
      const target = nodes(before.tree).find((n) => n.type === c.type)?.events
        .onChange;
      if (!target) throw Error("缺少可交互控件");
      const after = vm.run({ type: "event", target, value: c.value });
      const contains = (tree: Child[]) =>
        visible(tree).replace(/\s/g, "").includes(c.expect.replace(/\s/g, ""));
      pass =
        !diagnostics &&
        !contains(before.tree) &&
        contains(after.tree) &&
        JSON.stringify(before.state) !== JSON.stringify(after.state);
      if (!pass) error = "结果或状态不符合预期";
    } catch (e) {
      error = String(e).slice(0, 120);
    } finally {
      vm.close();
    }
    rows.push({
      model,
      task: c.id,
      pass,
      chars,
      firstControlMs,
      totalMs: elapsed(),
      skipped,
      diagnostics,
      ...usage,
      error,
    });
  }
console.table(rows);
mkdirSync("output", { recursive: true });
writeFileSync(
  "output/evaluation-" + (live ? "live" : "offline") + ".json",
  JSON.stringify({ live, rows }, null, 2),
);
if (rows.some((r) => r.pass !== (live || r.model === "offline/valid")))
  process.exitCode = 1;
