import { defineComponent } from "./define";
import { z } from "zod";
import { base, caption } from "./schemas";
const category = "Text";
const labels = [
  ["title", "Card or section title", '<title size="xl">Itinerary</title>'],
  ["heading", "Section heading", "<heading>Preparation</heading>"],
  [
    "text",
    "Body text with expressions and inline elements",
    "<text>Arriving in <bold>20 minutes</bold>.</text>",
  ],
  ["caption", "Secondary text", "<caption>Data as of last Friday</caption>"],
  [
    "label",
    "Control label",
    '<box><label>Nickname</label><input placeholder="Enter your nickname" bind="name"/></box>',
  ],
  [
    "badge",
    "Compact status label",
    '<row><badge color="success">Done</badge><badge>Pending</badge></row>',
  ],
  [
    "metric",
    "Emphasize a value and its unit",
    '<metric value={42} unit=" km"/>',
  ],
] as const;
export const texts = labels.map(([name, description, example]) => {
  return defineComponent({
    children: { kind: "content" },
    display: true,
    name,
    description,
    category,
    example,
    props: caption,
    minimalProps: name === "metric" ? ["value", "unit"] : [],
  });
});

export const tag_bold = defineComponent({
  children: { kind: "content" },
  display: true,
  name: "bold",
  category,
  description: "Bold inline text",
  example: "<text>Submit by <bold>Friday</bold>.</text>",
  props: base,
});

export const changes = (
  [
    ["del", "Mark deleted text"],
    ["ins", "Mark inserted text"],
  ] as const
).map(([name, description]) => {
  return defineComponent({
    children: { kind: "content" },
    display: true,
    name,
    category,
    description,
    example:
      "<text>Meeting moved from <del active>Tuesday</del> to <ins active>Thursday</ins>.</text>",
    props: caption,
    minimalProps: ["active"],
  });
});

export const tag_icon = defineComponent({
  children: { kind: "none" },
  display: true,
  name: "icon",
  minimalProps: ["name"],
  category,
  description: "Show an icon by name",
  props: caption,
  example:
    '<row><icon name="wallet" size="lg"/><text>Wallet balance</text></row>',
});

export const tag_notice = defineComponent({
  children: { kind: "content" },
  display: true,
  name: "notice",
  category,
  description: "Notice",
  props: base.extend({
    tone: z.enum(["info", "success", "warning"]).optional(),
  }),
  example: '<notice tone="success">Changes saved.</notice>',
});

export const tag_markdown = defineComponent({
  children: { kind: "content" },
  display: true,
  name: "markdown",
  internal: true,
  description: "Compiled Markdown block",
  props: base,
  example: "**Markdown**",
});

export const tag_MemoryCite = defineComponent({
  children: { kind: "content" },
  display: false,
  name: "MemoryCite",
  internal: true,
  description: "Citation placeholder in the response",
  props: base,
  example: "<MemoryCite/>",
});
