import { useState } from "react";
import { Check, Copy } from "lucide-react";

export const sdk = "./intelligent-ui-react-0.1.0.tgz";
export function CopyButton({
  text,
  label = "Copy",
}: {
  text: string;
  label?: string;
}) {
  const [copied, set] = useState(false);
  return (
    <button
      className="copy"
      aria-label={copied ? "Copied" : label}
      title={copied ? "Copied" : label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set(true);
          setTimeout(() => set(false), 1550);
        } catch {
          window.prompt("Copy this text", text);
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied && <span role="status">Copied</span>}
    </button>
  );
}
export const logo = (
  <a href="#/" className="brand">
    <img src="./mark.svg" alt="" />
    Intelligent UI
  </a>
);
export function Tabs<T extends string>({
  labels,
  value,
  onChange,
  label,
}: {
  labels: readonly T[];
  value: T;
  onChange: (t: T) => void;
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
