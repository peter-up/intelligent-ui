import { useState } from "react";
function CopyButton({ text }: { text: string }) {
  const [done, set] = useState(false);
  return (
    <button
      className="copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set(true);
          setTimeout(() => set(false), 1200);
        } catch {
          window.prompt("Copy text", text);
        }
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}
export function Tabs({
  labels,
  value,
  onChange,
  label,
}: {
  labels: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {labels.map((t) => (
        <button key={t} aria-pressed={value === t} onClick={() => onChange(t)}>
          {t}
        </button>
      ))}
    </div>
  );
}

export const replay =
  "npm ci\nnpx playwright-core install chromium\nnode replay.mjs";
const names = [
  "Intelligent UI",
  "json-render",
  "mdocui",
  "OpenUI Lang",
  "A2UI",
];
const formats = ["display", "json-render", "mdocui", "openui", "a2ui"];
export function comparison(
  study: boolean,
  sdk = false,
  abc = false,
  mixed = false,
) {
  if (mixed)
    return {
      formats: ["a", "mixed"],
      names: ["A · Original", "Markdown + UI"],
    };
  if (abc)
    return {
      formats: ["a", "b", "c"],
      names: ["A · Original", "B · Mixed", "C · Preferred"],
    };
  if (sdk)
    return {
      formats: ["sdk-minimal", "sdk-compact"],
      names: ["SDK Minimal", "SDK Compact"],
    };
  return study
    ? {
        formats: ["full", "compact", "minimal", "sdk-minimal", "names-only"],
        names: ["Full", "Compact", "Minimal", "SDK Minimal", "Names Only"],
      }
    : { formats, names };
}
export function Code({
  text,
  label = "TSX",
}: {
  text: string;
  label?: string;
}) {
  return (
    <div className="snippet">
      <div>
        <span>{label}</span>
        <CopyButton text={text} />
      </div>
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  );
}
export const num = (n: number) => n.toLocaleString("en-US");
export const time = (ms: number) => (ms / 1000).toFixed(2) + "s";
export interface Result {
  format: string;
  n: number;
  structural: number;
  clean: number;
  pass: number;
  pct: number;
  first: number;
  all4?: number;
  input: number;
  output: number;
  cached: number;
  meanFirstMs: number;
  meanTotalMs: number;
  p95ms: number;
}
export interface Trial {
  adoption?: ReturnType<typeof import("../openui/adoption").usage>;
  update?: { pass: boolean; note: string; browserPass: boolean };
  index: number;
  brief: string;
  format: string;
  repeat: number;
  strict: boolean;
  clean: boolean;
  pass: boolean;
  input: number;
  output: number;
  ms: number;
  firstMs: number;
  cached: number;
  issues: string;
  reason: string;
  repairs: number;
}
export interface Batch {
  batch: string;
  model: string;
  id: string;
  summary: Result[];
  questions: {
    name: string;
    reqs: number;
    prompt: string;
    jsonUser: string;
    band: string;
  }[];
  systemTokens: Record<string, number>;
  systems: Record<string, string>;
  trials: Trial[];
}
