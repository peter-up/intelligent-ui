import type { ComponentPrompt } from "./define";
import type { StandardName } from "./standard";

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
