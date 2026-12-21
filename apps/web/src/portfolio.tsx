import { useId, useState } from "react";
import { ArrowUpRight, ChartNoAxesCombined, Truck } from "lucide-react";
import { defineComponent } from "@intelligent-ui/react/display";
import { z } from "zod";
import { Tabs } from "./shared";

export const portfolio =
  '<Portfolio title="Portfolio value" balance={24860} />';
export const tracking = '<Shipment city="Brooklyn" status="In transit" />';
const periods = ["1W", "1M", "1Y"] as const;
const intervals = [
  {
    change: 4.2,
    labels: ["May 25", "May 27", "May 29", "May 31"],
    points: [
      14, 18, 14, 25, 24, 35, 47, 46, 42, 54, 59, 64, 52, 47, 55, 62, 65, 61,
      77, 75, 85, 88,
    ],
  },
  {
    change: 12.8,
    labels: ["May 1", "May 8", "May 15", "May 22", "May 31"],
    points: [
      12, 16, 14, 20, 29, 25, 26, 21, 23, 32, 36, 44, 42, 39, 41, 35, 44, 51,
      57, 54, 53, 49, 55, 64, 69, 65, 63, 71, 78, 76, 69, 72, 66, 72, 82, 88,
      86, 92,
    ],
  },
  {
    change: 32.6,
    labels: ["Jun", "Sep", "Dec", "Mar", "May"],
    points: [
      8, 15, 22, 32, 23, 26, 30, 28, 38, 41, 29, 35, 44, 56, 49, 59, 65, 73, 75,
      63, 69, 76, 81, 80, 85, 92,
    ],
  },
];
function Portfolio({ title, balance }: { title: string; balance: number }) {
  const [period, setPeriod] = useState<(typeof periods)[number]>("1M");
  const [focus, select] = useState<number | null>(null);
  const id = useId().replaceAll(":", "");
  const info = intervals[periods.indexOf(period)];
  const pts = info.points.map((n, i) => ({
    x: 4 + (i / (info.points.length - 1)) * 492,
    y: 164 - 1.55 * n,
    amount: balance * (1 - ((info.points.at(-1)! - n) * info.change) / 10000),
  }));
  const path = pts
    .map(({ x, y }, i) => {
      if (!i) return "M" + x + "," + y;
      const p = pts[i - 1],
        dx = (x - p.x) * 0.4;
      return "C" + [p.x + dx, p.y, x - dx, y, x, y].join(",");
    })
    .join(" ");
  const shown = pts[focus ?? pts.length - 1] ?? pts.at(-1)!;
  const money = shown.amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
  return (
    <div className="portfolio">
      <div className="balanceHead">
        <div>
          <ChartNoAxesCombined size={19} />
          {title}
        </div>
        <Tabs
          labels={periods}
          label="Chart period"
          value={period}
          onChange={(x) => {
            select(null);
            setPeriod(x);
          }}
        />
      </div>
      <div className="amount">
        <span>{money}</span>
        <b>
          <ArrowUpRight size={15} strokeWidth={2.6} />
          {info.change}%
        </b>
      </div>
      <div className="plot" onPointerLeave={() => select(null)}>
        <svg
          viewBox="0 0 500 175"
          preserveAspectRatio="none"
          role="img"
          aria-label={title + " rising " + info.change + "% over " + period}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            select(
              Math.max(
                0,
                Math.min(
                  pts.length - 1,
                  Math.round(
                    ((e.clientX - r.left) / r.width) * (pts.length - 1),
                  ),
                ),
              ),
            );
          }}
        >
          <defs>
            <linearGradient x1="0" y1="0" x2="0" y2="1" id={id}>
              <stop offset="0%" stopColor="currentColor" stopOpacity=".29" />
              <stop offset="100%" stopColor="currentColor" stopOpacity=".015" />
            </linearGradient>
          </defs>
          {[25, 72, 119, 166].map((y) => (
            <line
              key={y}
              x1="0"
              x2="500"
              y1={y}
              y2={y}
              stroke="#e0e3ec"
              strokeDasharray="4 5"
            />
          ))}
          <path d={path + " L496 166 H4 Z"} fill={"url(#" + id + ")"} />
          <path
            d={path}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          {focus != null && (
            <line
              x1={shown.x}
              x2={shown.x}
              y1={shown.y}
              y2={166}
              stroke="currentColor"
              strokeDasharray="4 4"
            />
          )}
        </svg>
        <span
          className="dot"
          style={{ left: shown.x / 5 + "%", top: shown.y / 1.75 + "%" }}
        />
      </div>
      <div className="xlabels">
        {info.labels.map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
    </div>
  );
}
defineComponent({
  name: "Portfolio",
  description: "Show a portfolio balance with selectable historical periods.",
  display: true,
  props: z.object({
    title: z.string().default("Portfolio value"),
    balance: z.number().min(0).max(1e10),
  }),
  example: portfolio,
  render: ({ props }) => <Portfolio {...props} />,
});
defineComponent({
  name: "Shipment",
  description: "A destination and delivery status.",
  display: true,
  props: z.object({ city: z.string(), status: z.string() }),
  example: tracking,
  render: ({ props }) => (
    <div className="shipment">
      <span>
        <Truck />
      </span>
      <div>
        <small>Delivery to {props.city}</small>
        <b>{props.status}</b>
      </div>
      <i />
    </div>
  ),
});
