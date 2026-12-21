import { defineComponent } from "./define";
import { base, layout } from "./schemas";
const category = "Layout";
const containers = [
  [
    "card",
    "Group one task in a bordered card",
    '<card title="Weekly goal"><text>Complete three workouts</text><progress value={2} max={3}/></card>',
  ],
  [
    "row",
    "Arrange content horizontally",
    '<row justify="between"><text>Delivery</text><badge color="success">Delivered</badge></row>',
  ],
  [
    "box",
    "Nestable flex container",
    '<box border radius="lg" padding={4}><title>Travel plans</title><caption>Hangzhou · Two days and one night</caption></box>',
  ],
  [
    "stack",
    "Stack elements vertically",
    "<stack gap={3}><text>First stop · Lake</text><text>Second stop · Tea garden</text></stack>",
  ],
  [
    "grid",
    "Divide space into equal columns",
    '<grid columns={2}><stat label="This week" value={12}/><stat label="Last week" value={9}/></grid>',
  ],
  [
    "grid-item",
    "Wrap a single grid cell",
    "<grid columns={2}><grid-item><badge>Morning</badge></grid-item><grid-item><badge>Afternoon</badge></grid-item></grid>",
  ],
] as const;
export const layouts = containers.map(([name, description, example]) => {
  return defineComponent({
    children: { kind: "content" },
    display: true,
    name,
    description,
    example,
    category,
    props: layout,
    minimalProps:
      name === "card" ? ["title"] : name === "grid" ? ["columns"] : [],
  });
});

export const tag_divider = defineComponent({
  children: { kind: "none" },
  display: true,
  name: "divider",
  category,
  description: "Separate adjacent content",
  props: base,
  example:
    "<box><text>Subtotal $60</text><divider/><bold>Total $60</bold></box>",
});

const listExample =
  "<list><list-item>Check the build</list-item><list-item>Publish a release</list-item></list>";
export const tag_list = defineComponent({
  children: { kind: "collection", accept: ["list-item"] },
  display: true,
  name: "list",
  category,
  description: "Ordered list",
  props: base,
  example: listExample,
});

export const tag_list_item = defineComponent({
  children: { kind: "content" },
  display: true,
  name: "list-item",
  category,
  description: "Item inside a list",
  props: base,
  example: listExample,
});

const tableExample = `<table>
  <table-row><table-cell>City</table-cell><table-cell align="end">Temperature</table-cell></table-row>
  <table-row><table-cell>Shanghai</table-cell><table-cell align="end">22°C</table-cell></table-row>
</table>`;
export const tag_table = defineComponent({
  children: { kind: "collection", accept: ["table-row"] },
  display: true,
  name: "table",
  category,
  description: "Horizontally scrollable table",
  props: base,
  example: tableExample,
});

export const tag_table_row = defineComponent({
  children: { kind: "collection", accept: ["table-cell"] },
  display: true,
  name: "table-row",
  category,
  description: "Row inside a table",
  props: base,
  example: tableExample,
});

export const tag_table_cell = defineComponent({
  children: { kind: "content" },
  display: true,
  name: "table-cell",
  category,
  description: "Cell inside a row",
  props: base,
  example: tableExample,
});
