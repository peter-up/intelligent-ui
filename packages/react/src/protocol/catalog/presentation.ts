import { z } from "zod";
import type { ComponentPrompt } from "./define";
import type { StandardName } from "./standard";

// Advertise a single useful input shape even when older clients send other
// JSON values. The runtime contract, including chart checks, stays separate.
const strings = z.array(z.string());
const numbers = z.array(z.number());
const labels = { labels: strings };
const slices = { ...labels, values: numbers };
const required = z.array(z.literal("required"));
const page = z.int().min(1);
export const promptTypes: Partial<
  Record<
    StandardName,
    Record<string, z.ZodType<unknown, string | number | unknown[]>>
  >
> = {
  ImageGallery: {
    images: z.array(z.object({ src: z.string(), alt: z.string() })),
  },
  ListItem: { image: z.tuple([z.string(), z.string()]) },
  BarChart: labels,
  HorizontalBarChart: labels,
  AreaChart: labels,
  LineChart: labels,
  RadarChart: labels,
  Series: { values: numbers },
  PieChart: slices,
  RadialChart: slices,
  SingleStackedBarChart: slices,
  Col: { data: z.array(z.union([z.string(), z.number()])) },
  TagBlock: { tags: strings },
  Button: { action: strings },
  Input: { rules: required },
  TextArea: { rules: required, rows: z.int().min(1).max(25) },
  Select: { rules: required },
  DatePicker: { rules: strings, value: z.array(z.iso.date()) },
  Slider: { rules: strings, defaultValue: numbers, value: numbers },
  CheckBoxGroup: { rules: strings, value: strings },
  RadioGroup: { rules: strings },
  SwitchGroup: { value: strings },
  Progress: { value: z.number().min(0).max(100) },
  PaginationBlock: { currentPage: page, totalPages: page },
  CalendarBlock: {
    defaultMonth: z.iso.date(),
    numberOfMonths: z.int().min(1).max(3),
  },
};

// These examples describe one way to write a component. They are never
// consulted when parsing, normalizing, validating, or rendering a response.
const recommendations: Partial<Record<StandardName, ComponentPrompt>> = {
  Table: {
    preferred: "shorthand",
    example:
      '<Table columns={["Item","Qty",{"label":"Order","type":"action"}]} rows={[["Tea",2,"Reorder"]]}/>',
  },
  Select: {
    preferred: "shorthand",
    example: '<Select name="period" options={["Day","Week"]}/>',
  },
  Buttons: {
    preferred: "shorthand",
    example: '<Buttons items={["Save","Cancel"]}/>',
  },
  ListBlock: {
    preferred: "shorthand",
    example: '<ListBlock items={["Tea","Coffee"]}/>',
  },
  Form: {
    preferred: "composed",
    requires: ["FormControl", "Input", "Buttons", "Button"],
    example:
      '<Form name="signup"><FormControl label="Email"><Input name="email" type="email"/></FormControl><Buttons items={["Subscribe"]}/></Form>',
  },
  FormControl: { preferred: "composed", hint: "One input per field." },
  CardHeader: {
    preferred: "props",
    example: '<CardHeader title="Orders" subtitle="This week"/>',
  },
  PieChart: {
    preferred: "props",
    example: '<PieChart labels={["Tea","Coffee"]} values={[60,40]}/>',
  },
  TabItem: {
    preferred: "composed",
    hint: "The tab body holds its visible content.",
  },
};
const chart: ComponentPrompt = { preferred: "shorthand" };
export function standardPrompt(
  name: StandardName,
  hasBody: boolean,
): ComponentPrompt {
  if (
    [
      "LineChart",
      "HorizontalBarChart",
      "BarChart",
      "AreaChart",
      "RadarChart",
    ].includes(name)
  )
    return chart;
  return recommendations[name] ?? { preferred: hasBody ? "composed" : "props" };
}
