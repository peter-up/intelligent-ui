import type { VNode } from "../types";

export type ChartData = "series" | "values" | "scatter";
function label(value: unknown) {
  return typeof value === "string" ? !!value.trim() : Number.isFinite(value);
}
function vector(values: unknown, length: number) {
  return (
    Array.isArray(values) &&
    values.length === length &&
    values.every(Number.isFinite)
  );
}

/** Enforce complete vectors before data slots are consumed by any adapter. */
export function chartIssue(kind: ChartData, node: VNode) {
  const { labels, values } = node.props;
  const children = node.children;
  if (kind === "scatter") {
    if (
      !children.length ||
      children.some(
        (s) =>
          typeof s === "string" ||
          s.type !== "ScatterSeries" ||
          !s.children.length ||
          s.children.some(
            (p) =>
              typeof p === "string" ||
              p.type !== "Point" ||
              !Number.isFinite(p.props.x) ||
              !Number.isFinite(p.props.y) ||
              (p.props.z !== undefined && !Number.isFinite(p.props.z)),
          ),
      )
    )
      return "incomplete-points";
    return;
  }
  if (!Array.isArray(labels) || !labels.length || !labels.every(label))
    return "invalid-chart-labels";
  if (kind === "values") {
    if (!vector(values, labels.length)) return "invalid-chart-values";
    return;
  }
  if (!children.length) return "missing-series";
  if (
    children.some(
      (s) =>
        typeof s === "string" ||
        !label(s.props.category) ||
        !vector(s.props.values, labels.length),
    )
  )
    return "invalid-series-values";
}
