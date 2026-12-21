import type { NormalizationRules } from "../../normalizer/rules";
import { promptTypes, standardPrompt } from "./presentation";
import { z } from "zod";
import source from "../../../../../third_party/generative-ui-bench/catalog/public-catalog.json";
import { defineComponent } from "./define";
import { childContracts, shorthand, hints, inputs } from "./standard-children";
import { standardExample } from "./samples";
export type StandardName = keyof typeof source;
export type Field = { t: string; req?: boolean; enum?: string[] };
export const standardCatalog = source as unknown as Record<
  string,
  { desc: string; props: [string, Field][] }
>;
export const standardNames = Object.keys(source) as StandardName[];
export const isStandard = (name: string): name is StandardName =>
  Object.hasOwn(source, name);
export const isSlot = (name: string, field: Field) =>
  name === "children" || field.t === "ref" || field.t === "refs";
export function standardSlots(name: string) {
  return isStandard(name)
    ? standardCatalog[name].props.filter(([key, v]) => isSlot(key, v))
    : [];
}
function field(p: Field) {
  const t = p.enum
    ? z.enum(p.enum)
    : p.t === "string"
      ? z.string()
      : p.t === "number"
        ? z.number()
        : p.t === "boolean"
          ? z.boolean()
          : z.array(z.unknown());
  return p.req ? t : t.optional();
}
const bars = {
  singleChildDefault: { field: "variant", child: "Series", value: "grouped" },
};
export const seriesGroup = {
  owners: [
    "BarChart",
    "HorizontalBarChart",
    "AreaChart",
    "LineChart",
    "RadarChart",
  ],
  child: "Series",
  kind: "series",
} as const;
const rules: Partial<Record<StandardName, NormalizationRules>> = {
  CheckBoxGroup: { transparentWrappers: ["Checklist"] },
  Series: { seriesData: true, aliases: { name: "category" } },
  Col: { numericColumn: true, aliases: { header: "label" } },
  BarChart: bars,
  HorizontalBarChart: bars,
  Callout: {
    enumAliases: {
      variant: {
        default: "neutral",
        highlight: "info",
        destructive: "error",
        critical: "error",
      },
    },
  },
  Slider: {
    enumAliases: { variant: { default: "continuous", single: "continuous" } },
  },
  SingleStackedBarChart: { valuesFromSeries: "Series" },
  FormControl: {
    adjacentData: { owners: ["Select"], child: "SelectItem", kind: "options" },
    liftNested: {
      parents: ["Form", "FormControl"],
      inputs,
    },
  },
  Card: {
    adjacentData: seriesGroup,
    group: { tag: "div", props: { variant: "clear" } },
    enumAliases: {
      variant: {
        row: { value: "clear", copyTo: "direction" },
        column: { value: "clear", copyTo: "direction" },
      },
    },
  },
  Badge: {
    enumAliases: {
      variant: Object.fromEntries(
        ["success", "warning", "info", "danger", "error", "neutral"].map(
          (tone) => [
            tone,
            {
              copyTo: "tone",
              value:
                tone === "danger" || tone === "error"
                  ? "destructive"
                  : "secondary",
            },
          ],
        ),
      ),
    },
  },
};
function standardRules(
  name: StandardName,
  fields: [string, Field][],
): NormalizationRules {
  const bareEnums: Record<string, string[]> = {};
  for (const [k, f] of fields) {
    if (isSlot(k, f)) continue;
    if (f.enum) bareEnums[k] = f.enum;
  }
  return { bareEnums, ...rules[name] };
}
const categories: Record<string, string> = {};
for (const [category, items] of Object.entries({
  "Layout and basics":
    "Card CardHeader TextContent MarkDownRenderer Separator Heading Label Blockquote InlineCode CodeBlock",
  "Feedback and status":
    "Tag TagBlock Alert Badge Progress Callout TextCallout",
  "Images and avatars": "Image ImageBlock ImageGallery Avatar",
  "Data visualization":
    "BarChart HorizontalBarChart RadarChart PieChart RadialChart ScatterChart SingleStackedBarChart LineChart AreaChart Series Slice ScatterSeries Point Table Col",
  "Forms and options":
    "Form FormControl Buttons Button Input TextArea Select SelectItem DatePicker Slider CheckBoxGroup CheckBoxItem RadioGroup RadioItem SwitchGroup SwitchItem CalendarBlock",
  "Navigation and lists":
    "Steps StepsItem Tabs TabItem Accordion AccordionItem SectionBlock SectionItem Carousel PaginationBlock ListBlock ListItem FollowUpBlock FollowUpItem",
  "Dialogs and drawers": "DialogBlock DrawerBlock AlertDialogBlock",
}))
  for (const name of items.split(" ")) categories[name] = category;
export const standardContracts = standardNames.map((name) => {
  const def = standardCatalog[name];
  const baseProps = z.object(
    Object.fromEntries(
      def.props
        .filter(([k, p]) => !isSlot(k, p))
        .map(([k, p]) => [k, field(p)]),
    ),
  );
  const props =
    name === "Badge"
      ? baseProps.extend({ tone: z.string().optional() })
      : baseProps;
  const events: Record<string, z.ZodType> = {};
  if (
    "Input TextArea Select DatePicker Slider CheckBoxGroup RadioGroup SwitchGroup CalendarBlock PaginationBlock Tabs Carousel Accordion SectionBlock"
      .split(" ")
      .includes(name)
  )
    events.onChange = z.json();
  if (
    "Button FollowUpItem ListItem AlertDialogBlock Col"
      .split(" ")
      .includes(name)
  )
    events.onClick = z.void();
  if (name === "Form") events.onSubmit = z.record(z.string(), z.json());
  const slots = standardSlots(name);
  const description =
    def.desc +
    (slots.length
      ? " Nested children: " +
        slots
          .map(
            ([key, t]) =>
              key + (t.req ? "" : "?") + (t.t === "ref" ? " (one)" : " (list)"),
          )
          .join(", ")
      : "");
  return defineComponent({
    children: childContracts[name],
    chartData:
      shorthand[name]?.kind === "chart"
        ? "series"
        : name === "ScatterChart"
          ? "scatter"
          : ["PieChart", "RadialChart", "SingleStackedBarChart"].includes(name)
            ? "values"
            : undefined,
    promptTypes: promptTypes[name],
    prompt: standardPrompt(
      name,
      ["single", "collection", "slots", "content"].includes(
        childContracts[name].kind,
      ),
    ),
    displayDescription: def.desc,
    minimalProps: def.props
      .filter(
        ([k, f]) =>
          !isSlot(k, f) &&
          ![
            "size",
            "variant",
            "triggerVariant",
            "align",
            "justify",
            "rules",
          ].includes(k),
      )
      .map(([k]) => k),
    compactProps: name === "CardHeader" ? ["title", "subtitle"] : [],
    shorthand: shorthand[name],
    hints: hints[name],
    normalize: standardRules(name, def.props),
    name,
    hiddenProps: name === "Badge" ? ["tone"] : [],
    category: categories[name],
    description,
    props,
    events,
    display: true,
    example: standardExample(name),
  });
});
