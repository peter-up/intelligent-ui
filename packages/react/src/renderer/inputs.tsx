import React, { useState, type CSSProperties } from "react";
// Reflect native input immediately. On the next frame the VM is authoritative.
export function Check({
  checked,
  change,
}: {
  checked: boolean;
  change: (v: boolean) => void;
}) {
  const [local, set] = useState(checked);
  React.useLayoutEffect(() => set(checked), [checked, change]);
  return (
    <input
      type="checkbox"
      checked={local}
      onChange={(ev) => {
        set(ev.target.checked);
        change(ev.target.checked);
      }}
    />
  );
}
export function Range({
  label,
  value,
  min,
  max,
  step,
  change,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  change: (v: number) => void;
}) {
  const [local, set] = useState(value);
  const active = React.useRef(false);
  React.useLayoutEffect(() => {
    if (!active.current) set(value);
  }, [value, change]);
  return (
    <input
      type="range"
      aria-label={label || "Value"}
      min={min}
      max={max}
      step={step}
      value={local}
      onPointerDown={() => (active.current = true)}
      onPointerUp={() => (active.current = false)}
      onPointerCancel={() => (active.current = false)}
      onChange={(ev) => {
        set(ev.target.valueAsNumber);
        change(ev.target.valueAsNumber);
      }}
      style={
        {
          "--pct": (100 * (local - min)) / (max - min || 1) + "%",
        } as CSSProperties
      }
    />
  );
}
export function EditorInput({
  value,
  placeholder,
  change,
}: {
  value: string;
  placeholder: string;
  change: (s: string) => void;
}) {
  const [local, set] = useState(value);
  const active = React.useRef(false);
  React.useEffect(() => {
    if (!active.current) set(value);
  }, [value]);
  return (
    <input
      className="field"
      placeholder={placeholder}
      value={local}
      onFocus={() => (active.current = true)}
      onBlur={() => (active.current = false)}
      onChange={(e) => {
        set(e.target.value);
        change(e.target.value);
      }}
    />
  );
}
