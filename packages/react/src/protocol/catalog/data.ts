import { defineComponent } from "./define";
import { caption, chart, range, text } from "./schemas";
const category = "Data";
export const tag_stat = defineComponent({
  children: { kind: "none" },
  display: true,
  name: "stat",
  category,
  description: "A metric with a label",
  props: caption,
  minimalProps: ["label", "value", "unit"],
  example: '<stat label="Distance this week" value={18.6} unit=" km"/>',
});

export const tag_progress = defineComponent({
  children: { kind: "none" },
  display: true,
  name: "progress",
  category,
  description: "Progress toward a goal",
  props: range,
  minimalProps: ["max", "value"],
  example:
    "<box><text>Tasks completed 7 / 10</text><progress value={7} max={10}/></box>",
});

export const charts = (
  [
    ["linechart", "Line chart for trends"],
    ["barchart", "Bar chart for comparisons"],
    ["chart", "Chart with configurable data series"],
    ["Chart", "Legacy chart using a content object"],
  ] as const
).map(([name, description]) => {
  const data =
    '[{label:"Mon",value:4},{label:"Tue",value:7},{label:"Wed",value:5},{label:"Thu",value:9}]';
  const attrs =
    name === "Chart"
      ? `content={{chartType:"bar",data:${data},xKey:"label"}}`
      : `data={${data}}`;
  return defineComponent({
    children: { kind: "none" },
    display: true,
    name,
    displayDescription: description,
    description: description + ". Clicks return a one-based index as a string",
    category,
    props: chart,
    minimalProps: name === "Chart" ? ["content"] : ["data"],
    events: { onChange: text },
    example: `{@body const [day,setDay]=DIL.useState("1")}
<card title="Orders this week">
  <${name} ${attrs} selected={day} onChange={setDay}/>
  <caption>Selected day {day}</caption>
</card>`,
  });
});
