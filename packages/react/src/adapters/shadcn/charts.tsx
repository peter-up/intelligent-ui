import { slot } from "./host";
import { useLabelText } from "./host";
import { useEnglish } from "./host";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  RadialBarChart,
  RadialBar,
  ScatterChart,
  Scatter,
  ZAxis,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { array, parts, words, type StandardProps } from "./host";
import { str } from "../../renderer/props";
const shades = [
  "#2563eb",
  "#0d9488",
  "#d97706",
  "#8b5cf6",
  "#dc526c",
  "#0891b2",
  "#84a33b",
];
const color = (i: number) =>
  "var(--iui-chart-" +
  ((i % shades.length) + 1) +
  ", " +
  shades[i % shades.length] +
  ")";
function number(v: unknown) {
  if (typeof v === "number") return v;
  const raw = str(v)
    .replace(/[,$%£¥€]/g, "")
    .trim();
  return raw && Number.isFinite(Number(raw)) ? Number(raw) : null;
}
export default function ChartView(v: StandardProps) {
  const labelText = useLabelText();
  const en = useEnglish();

  const { name, props: p } = v;
  const labels = words(p.labels).map(labelText);
  const curve =
    p.variant === "step"
      ? "step"
      : p.variant === "natural"
        ? "natural"
        : "linear";
  const series = (
    name === "ScatterChart"
      ? []
      : slot(v, "series").filter((n) => n.type === "Series")
  ).map((n) => ({
    name: labelText(n.props.category),
    values: array(n.props.values),
  }));
  const points = (name === "ScatterChart" ? slot(v, "datasets") : []).map(
    (n) => ({
      name: labelText(n.props.name),
      data: parts(n.children).map((c) => c.props),
    }),
  );
  const rows = labels.map((label, i) => ({
    label,
    fill: color(i),
    value: number(array(p.values)[i]),
    ...Object.fromEntries(series.map((s, j) => ["s" + j, number(s.values[i])])),
  }));
  const grid = (
    <CartesianGrid
      vertical={false}
      stroke="var(--iui-border,#e6e9ee)"
      strokeDasharray="3 3"
    />
  );
  const tip = (
    <Tooltip
      contentStyle={{
        background: "var(--iui-card,white)",
        borderRadius: 10,
        fontSize: 12,
        color: "var(--iui-ink,#132338)",
      }}
    />
  );
  const vertical = name === "HorizontalBarChart";
  const axes = (
    <>
      {grid}
      <XAxis
        dataKey={vertical ? undefined : "label"}
        type={vertical ? "number" : "category"}
        tickLine={false}
        axisLine={false}
        tick={{ fontSize: 11 }}
        minTickGap={14}
      />
      <YAxis
        width={vertical ? 93 : 45}
        type={vertical ? "category" : "number"}
        dataKey={vertical ? "label" : undefined}
        tickLine={false}
        axisLine={false}
        tick={{ fontSize: 11 }}
      />
      {tip}
    </>
  );
  const bars = series.map((s, i) => (
    <Bar
      key={i}
      dataKey={"s" + i}
      name={s.name}
      stackId={p.variant === "stacked" ? "stack" : undefined}
      fill={color(i)}
      radius={3}
      isAnimationActive={false}
    />
  ));
  const legend = series.length
    ? series.map((s) => s.name)
    : points.length
      ? points.map((s) => s.name)
      : labels;
  const chart = () => {
    switch (name) {
      case "LineChart":
        return (
          <LineChart data={rows}>
            {axes}
            {series.map((s, i) => (
              <Line
                key={i}
                type={curve}
                dataKey={"s" + i}
                name={s.name}
                stroke={color(i)}
                strokeWidth={2.4}
                dot={rows.length < 12}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        );
      case "AreaChart":
        return (
          <AreaChart data={rows}>
            {axes}
            {series.map((s, i) => (
              <Area
                key={i}
                type={curve}
                dataKey={"s" + i}
                name={s.name}
                stroke={color(i)}
                fill={color(i)}
                fillOpacity={0.15}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        );
      case "BarChart":
      case "HorizontalBarChart":
        return (
          <BarChart data={rows} layout={vertical ? "vertical" : "horizontal"}>
            {axes}
            {bars}
          </BarChart>
        );
      case "PieChart":
        return (
          <PieChart>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="label"
              outerRadius="88%"
              innerRadius={p.variant === "donut" ? "52%" : 0}
              startAngle={p.appearance === "semiCircular" ? 180 : 90}
              endAngle={p.appearance === "semiCircular" ? 0 : -270}
              paddingAngle={1}
              isAnimationActive={false}
            >
              {rows.map((r, i) => (
                <Cell key={i} fill={r.fill} />
              ))}
            </Pie>
            {tip}
          </PieChart>
        );
      case "RadialChart":
        return (
          <RadialBarChart data={rows} innerRadius="24%" outerRadius="98%">
            <RadialBar dataKey="value" background isAnimationActive={false} />
            {tip}
          </RadialBarChart>
        );
      case "RadarChart":
        return (
          <RadarChart data={rows} outerRadius="70%">
            <PolarGrid />
            <PolarAngleAxis dataKey="label" tick={{ fontSize: 11 }} />
            {series.map((s, i) => (
              <Radar
                key={i}
                dataKey={"s" + i}
                name={s.name}
                stroke={color(i)}
                fill={color(i)}
                fillOpacity={0.18}
                isAnimationActive={false}
              />
            ))}
            {tip}
          </RadarChart>
        );
      case "ScatterChart":
        return (
          <ScatterChart>
            {grid}
            <XAxis
              type="number"
              dataKey="x"
              name={labelText(p.xLabel) || "x"}
            />
            <YAxis
              width={45}
              type="number"
              dataKey="y"
              name={labelText(p.yLabel) || "y"}
            />
            <ZAxis dataKey="z" range={[50, 250]} />
            {tip}
            {points.map((s, i) => (
              <Scatter
                key={i}
                name={s.name}
                data={s.data}
                fill={color(i)}
                isAnimationActive={false}
              />
            ))}
          </ScatterChart>
        );
      default:
        return (
          <BarChart
            data={[Object.fromEntries(rows.map((r, i) => ["s" + i, r.value]))]}
            layout="vertical"
          >
            <XAxis type="number" hide />
            <YAxis type="category" hide />
            {tip}
            {rows.map((r, i) => (
              <Bar
                key={i}
                stackId="single"
                dataKey={"s" + i}
                name={r.label}
                fill={r.fill}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        );
    }
  };
  const data = points.length
    ? points.flatMap((s) => s.data.map((row) => [s.name, row.x, row.y, row.z]))
    : labels.map((label, i) => [
        label,
        ...(series.length
          ? series.map((s) => s.values[i])
          : [array(p.values)[i]]),
      ]);
  if (
    !data.length ||
    !legend.length ||
    data.some((r) =>
      r.slice(1, points.length ? 3 : undefined).some((n) => number(n) == null),
    )
  )
    return (
      <div role="alert">{en ? "Incomplete chart data" : "图表数据不完整"}</div>
    );
  return (
    <figure
      className="iui-chart"
      aria-label={[labelText(p.xLabel), labelText(p.yLabel), ...legend]
        .filter(Boolean)
        .join(" · ")}
    >
      <figcaption>
        {legend.map((label, i) => (
          <span key={i}>
            <i style={{ background: color(i) }} />
            {label}
            {!points.length && !series.length
              ? " · " + str(array(p.values)[i])
              : ""}
          </span>
        ))}
      </figcaption>
      <div
        className="iui-plot"
        style={{
          height:
            name === "SingleStackedBarChart"
              ? 48
              : vertical
                ? Math.max(212, labels.length * 32)
                : 240,
        }}
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={1}
          initialDimension={{ width: 460, height: 240 }}
        >
          {chart()}
        </ResponsiveContainer>
      </div>
      <details>
        <summary>
          {[
            labelText(p.xLabel),
            labelText(p.yLabel),
            en ? "View data" : "查看数据",
          ]
            .filter(Boolean)
            .join(" · ")}
        </summary>
        <div className="iui-scroll">
          <table>
            <thead>
              <tr>
                {(points.length
                  ? [en ? "Series" : "系列", "X", "Y", "Z"]
                  : [
                      en ? "Item" : "项目",
                      ...(series.length ? legend : [en ? "Value" : "数值"]),
                    ]
                ).map((l, i) => (
                  <th key={i}>{l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((r, i) => (
                <tr key={i}>
                  {r.map((s, j) => (
                    <td key={j}>{str(s)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
