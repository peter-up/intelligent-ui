import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Usage } from "../packages/react/src/server/model";
import { formats, type Format } from "./comparison";
import { groups, type Group } from "./prompt-cases";

export type Trial = Usage & {
  group: Group;
  format: Format;
  task: string;
  systemEstimate: number;
  visibleEstimate: number;
  firstMs: number | null;
  totalMs: number;
  pass: boolean;
  strict: boolean;
  reason: string;
};

export function summarize(rows: Trial[]) {
  return groups.flatMap((group) =>
    formats.map((format) => {
      const set = rows.filter((r) => r.group === group && r.format === format);
      const sum = (
        key:
          | "prompt_tokens"
          | "completion_tokens"
          | "cached_tokens"
          | "reasoning_tokens"
          | "visibleEstimate",
      ) =>
        set.every((r) => r[key] != null)
          ? set.reduce((v, r) => v + r[key]!, 0)
          : null;
      const mean = (key: "firstMs" | "totalMs") =>
        set.every((r) => r[key] != null)
          ? Math.round(set.reduce((v, r) => v + r[key]!, 0) / set.length)
          : null;
      return {
        group,
        format,
        system: set[0].systemEstimate,
        input: sum("prompt_tokens"),
        cached: sum("cached_tokens"),
        output: sum("completion_tokens"),
        reasoning: sum("reasoning_tokens"),
        visibleEstimate: sum("visibleEstimate"),
        passed: set.filter((r) => r.pass).length,
        strict: set.filter((r) => r.strict).length,
        trials: set.length,
        meanFirstMs: mean("firstMs"),
        meanTotalMs: mean("totalMs"),
      };
    }),
  );
}
export function writeSummary(dir: string, rows: Trial[]) {
  const table = summarize(rows);
  console.table(table);
  for (const [name, records] of [
    ["summary", table],
    ["trials", rows],
  ] as const) {
    const keys = [...new Set(records.flatMap((r) => Object.keys(r)))];
    const lines = records.map((r) =>
      keys
        .map((k) => JSON.stringify((r as Record<string, unknown>)[k] ?? ""))
        .join(","),
    );
    writeFileSync(
      join(dir, name + ".csv"),
      "\uFEFF" + [keys.join(","), ...lines].join("\r\n") + "\r\n",
    );
  }
}
