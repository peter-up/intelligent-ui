import { useState } from "react";
import type { VNode } from "../protocol";
import { str, num } from "./props";
const colors = ["#3584e4", "#0fa987", "#d77c27", "#9552d8"];
type Props = VNode["props"];
export function Chart({
  p,
  change,
  type,
}: {
  p: Props;
  change: (s: string) => void;
  type: string;
}) {
  const [hover, focus] = useState(-1);
  const c = (p.content ?? p) as Props;
  const data = Array.isArray(c.data)
    ? c.data.filter(Boolean).slice(0, 200)
    : [];
  if (!data.length) return null;
  const series: Props[] =
    Array.isArray(c.series) && c.series.length
      ? c.series.slice(0, 6)
      : [
          {
            dataKey:
              typeof data[0] === "object" && "y" in data[0] ? "y" : "value",
          },
        ];
  const bars =
    type === "barchart" || c.chartType === "bar" || series[0]?.type === "bar";
  const value = (s: Props, i: number) =>
    num(data[i]?.[str(s?.dataKey)] ?? data[i]);
  const label = (i: number) =>
    str(
      data[i]?.[str(c.xKey ?? (c.xAxis as Props)?.dataKey)] ??
        data[i]?.label ??
        data[i]?.x ??
        i + 1,
    );
  const values = series.flatMap((s) => data.map((_, i) => value(s, i)));
  const min = bars ? Math.min(0, ...values) : Math.floor(Math.min(...values));
  const max = Math.max(min + 1, ...values),
    dx = 510 / (bars ? data.length : Math.max(1, data.length - 1));
  const x = (i: number) => 59 + dx * (i + (bars ? 0.5 : 0)),
    y = (n: number) => 161 - (136 * (n - min)) / (max - min);
  const idx = hover >= 0 ? hover : num(p.selected) - 1;
  return (
    <div className="chart" onMouseLeave={() => focus(-1)}>
      {str(c.title)}
      <div className="legend">
        {series.map((s, j) => (
          <span key={j} style={{ color: colors[j % 4] }}>
            {str(s?.label)}{" "}
            {idx >= 0
              ? label(idx) +
                " · " +
                str(s?.valuePrefix) +
                value(s, idx) +
                str(c.unit)
              : ""}
          </span>
        ))}
      </div>
      <svg
        viewBox="0 0 600 195"
        role="img"
        aria-label={str(c.title) || "Data chart"}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const v = min + (max - min) * t;
          return (
            <g key={t}>
              <path d={`M54 ${y(v)}h520`} stroke="currentColor" opacity=".12" />
              <text x="46" y={y(v) + 4} textAnchor="end">
                {+v.toFixed(2)}
              </text>
            </g>
          );
        })}
        {series.map((s, j) => (
          <g key={j} fill={colors[j % 4]}>
            {!bars && (
              <polyline
                points={data
                  .map((_, i) => [x(i), y(value(s, i))].join(","))
                  .join(" ")}
                stroke={colors[j % 4]}
                strokeWidth={2.5}
                fill="none"
              />
            )}
            {data.map((_, i) =>
              bars ? (
                <rect
                  key={i}
                  x={x(i) - dx * 0.32 + (j * dx * 0.64) / series.length}
                  y={Math.min(y(value(s, i)), y(0))}
                  width={(dx * 0.63) / series.length}
                  height={Math.abs(y(0) - y(value(s, i)))}
                  rx={3}
                />
              ) : (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(value(s, i))}
                  r={idx === i ? 6 : 3.5}
                />
              ),
            )}
          </g>
        ))}
        {data.map((_, i) => (
          <g
            key={i}
            onMouseEnter={() => focus(i)}
            onClick={() => change(String(i + 1))}
          >
            {i % Math.ceil(data.length / 10) === 0 && (
              <text x={x(i)} y="185" textAnchor="middle">
                {label(i)}
              </text>
            )}
            <rect
              x={x(i) - dx / 2}
              width={dx}
              height="170"
              fill="transparent"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
