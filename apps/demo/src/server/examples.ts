import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { setTimeout as delay } from "node:timers/promises";
import { examples as metadata } from "../examples";
import { displayExample } from "../examples/display";
import type {
  Program,
  RenderMode,
  DisplayProfile,
} from "@intelligent-ui/react/protocol";

function fixture(name: string) {
  return readFileSync(
    new URL("../../../../fixtures/genui-" + name, import.meta.url),
    "utf8",
  );
}
export const examples = metadata.map((example) => ({
  ...example,
  source:
    example.id === "billing"
      ? fixture("source.dil.md")
      : readFileSync(
          new URL("../examples/" + example.id + ".dil", import.meta.url),
          "utf8",
        ).trimEnd(),
}));

export function capturedProgram(program: Program): Program {
  return {
    ...program,
    code: fixture("compiled.js.txt"),
    constants: JSON.parse(fixture("constants.json")),
    fallbackMarkdown: fixture("fallback.md"),
  };
}
export async function* capturedStream(signal: AbortSignal) {
  const path = new URL("../../../../fixtures/billing.sse.gz", import.meta.url);
  const blocks = gunzipSync(readFileSync(path)).toString().trim().split("\n\n");
  for (const block of blocks) {
    if (signal.aborted) return;
    yield block + "\n\n";
    await delay(36);
  }
}
export async function* replay(source: string, slow: boolean) {
  const step = slow
    ? Math.max(18, Math.ceil(source.length / 135))
    : source.length || 1;
  for (let i = 0; i < source.length; i += step) {
    if (slow) await delay(65);
    yield source.slice(i, i + step);
  }
}
export function localAnswer(
  question: string,
  previous?: Record<string, unknown>,
  mode: RenderMode = "interactive",
  profile?: DisplayProfile,
) {
  if (/^\s*(?:\{@body|%%js|<[a-zA-Z])/.test(question)) return question;
  if (mode === "display") {
    const example = examples.find(
      (e) => e.mode === "display" && e.match.test(question),
    );
    return (
      (example && displayExample(profile)) ??
      example?.source ??
      "当前为本地纯展示模式。试试「本周订单简报」，或在源码编辑器中输入 Markdown 和静态组件。"
    );
  }
  if (previous && /当前|刚才|现在|上面|状态/.test(question))
    return (
      "上一条回答当前的交互状态如下。\n\n```json\n" +
      JSON.stringify(previous, null, 2) +
      "\n```"
    );
  return (
    examples.find((e) => e.mode !== "display" && e.match.test(question))
      ?.source ??
    "当前是本地演示模式。可以试试「星轨演示」「计算贝果配方」「跑步分析」或「发布清单」，也可以直接粘贴 DIL 源码。自由问答需要在服务端配置模型。"
  );
}
