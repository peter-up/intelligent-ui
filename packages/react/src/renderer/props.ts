import type { CSSProperties } from "react";
import type { VNode } from "../protocol";
export const str = (x: unknown) =>
  typeof x === "string" || typeof x === "number" ? String(x) : "";
export const num = (v: unknown, d = 0) =>
  Number.isFinite(Number(v)) ? Number(v) : d;
const space = (v: unknown, d: number) =>
  Math.min(80, Math.max(0, num(v, d) * 4));
export const length = (x: unknown) =>
  /^\d{1,3}(?:\.\d{1,2})?(?:%|px)$/.test(str(x)) ? str(x) : undefined;
export function layoutStyle(t: string, p: VNode["props"]): CSSProperties {
  const flex = t === "row" || p.dir === "row";
  return {
    width: length(p.width),
    height: length(p.height),
    flex: p.flex === "1" ? 1 : undefined,
    backgroundColor: /^#[0-9a-f]{6}$/i.test(str(p.background))
      ? str(p.background)
      : undefined,
    overflow: p.clip ? "hidden" : undefined,
    gap: space(p.gap, t === "card" ? 3 : 2),
    padding: space(p.padding ?? p.pad, t === "card" ? 4 : 0),
    justifyContent:
      p.justify === "between" ? "space-between" : str(p.justify) || undefined,
    alignItems: str(p.align) || (flex ? "center" : undefined),
    flexWrap: p.wrap === "wrap" ? "wrap" : undefined,
    flexDirection: flex ? "row" : "column",
    gridTemplateColumns:
      t === "grid"
        ? `repeat(${Math.max(1, Math.min(8, Math.floor(num(p.columns, 2))))},minmax(0,1fr))`
        : undefined,
    borderRadius:
      p.radius === "2xl" || t === "card" ? 18 : p.radius ? 12 : undefined,
  };
}

export function attributes(name: string, props: VNode["props"]) {
  return {
    "data-d-component": name,
    "data-tone": str(props.color),
    "data-size": str(props.size),
    "data-bg": str(props.background),
    "data-block": !!props.block,
  };
}
