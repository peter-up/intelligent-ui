import { z } from "zod";
export const text = z.string().max(64000);
export const num = z.number().finite();
export const flag = z.boolean();
export const value = z.union([text, num, flag]);
export const dim = z.union([text, num]);
export const base = z.object({
  key: dim.optional(),
  size: text.optional(),
  color: text.optional(),
  background: text.optional(),
  weight: text.optional(),
  width: dim.optional(),
  height: dim.optional(),
  flex: dim.optional(),
  align: text.optional(),
  variant: text.optional(),
  inline: flag.optional(),
  tabularNums: flag.optional(),
  disabled: flag.optional(),
  block: flag.optional(),
  label: text.optional(),
  title: text.optional(),
  unit: text.optional(),
  bind: text.optional(),
});
export const commonProps = Object.keys(base.shape);
export const layout = base
  .extend({
    gap: dim,
    pad: dim,
    padding: dim,
    radius: dim,
    justify: text,
    clip: flag,
    border: flag,
    wrap: text,
    dir: text,
    columns: num.int().min(1).max(8),
    direction: text,
    value,
    marker: text,
  })
  .partial();
export const caption = base
  .extend({ value, active: flag, name: text })
  .partial();
export const range = base
  .extend({
    min: num,
    max: num,
    step: num.positive(),
    value: num,
    ticks: z.array(dim).max(50),
  })
  .partial();
export const choices = base
  .extend({
    options: z
      .array(z.union([dim, z.object({ label: text, value: dim })]))
      .max(400),
    value: dim,
  })
  .partial();
export const chart = base
  .extend({
    content: z.record(z.string(), z.unknown()),
    data: z.array(z.unknown()).max(2000),
    series: z.array(z.unknown()),
    xAxis: z.unknown(),
    yAxis: z.unknown(),
    selected: dim,
    chartType: text,
    xKey: text,
  })
  .partial();
