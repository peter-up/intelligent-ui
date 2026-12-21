import type { Trial } from "./prompt-results";
import { formats } from "./comparison";
import { groups } from "./prompt-cases";

export type Observation = Trial & {
  index: number;
  id: string;
  size: number;
  button: boolean;
  source: string;
  time: string;
};
export function wilson(passed: number, n: number) {
  if (
    !Number.isInteger(n) ||
    !Number.isInteger(passed) ||
    n <= 0 ||
    passed < 0 ||
    passed > n
  )
    throw Error("Invalid counts");
  const z = 1.959963984540054,
    p = passed / n,
    den = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / den,
    half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return [Math.max(0, center - half), Math.min(1, center + half)].map(
    (x) => +(100 * x).toFixed(1),
  );
}
export function pair(a: Observation[], b: Observation[]) {
  const refs = new Map(b.map((r) => [r.id, r.pass]));
  const result = { both: 0, onlyFirst: 0, onlySecond: 0, neither: 0 };
  if (a.length !== b.length || refs.size !== b.length)
    throw Error("Unpaired trials");
  for (const r of a) {
    const other = refs.get(r.id);
    if (other === undefined) throw Error("Missing trial " + r.id);
    refs.delete(r.id);
    if (r.pass && other) result.both++;
    else if (r.pass) result.onlyFirst++;
    else if (other) result.onlySecond++;
    else result.neither++;
  }
  return result;
}

export function summarizeReliability(rows: Observation[]) {
  return groups.flatMap((group) =>
    formats.map((format) => {
      const data = rows.filter((r) => r.group === group && r.format === format);
      if (!data.length) throw Error("Missing configuration");
      const passed = data.filter((r) => r.pass).length;
      const [low, high] = wilson(passed, data.length);
      function total(
        key:
          | "prompt_tokens"
          | "completion_tokens"
          | "reasoning_tokens"
          | "cached_tokens"
          | "visibleEstimate",
      ) {
        if (data.some((r) => r[key] == null)) return null;
        return data.reduce((sum, r) => sum + r[key]!, 0);
      }
      const ms = (key: "firstMs" | "totalMs", q?: number) => {
        const times = data
          .map((r) => r[key])
          .filter((t) => t !== null)
          .sort((a, b) => a - b);
        if (!times.length) return null;
        if (q) return times[Math.ceil(times.length * q) - 1];
        return Math.round(times.reduce((s, v) => s + v, 0) / times.length);
      };
      const subset = (key: "size" | "button", value: boolean | number) =>
        data.filter((r) => r[key] === value && r.pass).length;
      const reasons: Record<string, number> = {};
      for (const r of data)
        if (!r.pass) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
      return {
        group,
        format,
        passed,
        n: data.length,
        low,
        high,
        strict: data.filter((r) => r.strict).length,
        noButton: subset("button", false),
        button: subset("button", true),
        bySize: [1, 2, 3, 4, 5].map((n) => subset("size", n)),
        reasons,
        system: data[0].systemEstimate,
        input: total("prompt_tokens"),
        cached: total("cached_tokens"),
        output: total("completion_tokens"),
        reasoning: total("reasoning_tokens"),
        visible: total("visibleEstimate"),
        meanFirstMs: ms("firstMs"),
        meanTotalMs: ms("totalMs"),
        p50ms: ms("totalMs", 0.5),
        p95ms: ms("totalMs", 0.95),
      };
    }),
  );
}
