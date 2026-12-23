import { standardNames, type StandardName } from "./standard";

const basic = [
  "Card",
  "CardHeader",
  "TextContent",
  "Button",
  "Buttons",
  "Progress",
  "Accordion",
  "AccordionItem",
] as const satisfies readonly StandardName[];

const enhanced = [
  ...basic,
  "Image",
  "BarChart",
  "LineChart",
  "Series",
  "RadioGroup",
  "RadioItem",
  "CheckBoxGroup",
  "CheckBoxItem",
] as const satisfies readonly StandardName[];

function preset(
  names: readonly StandardName[],
  displayTemplate: "concise" | "mixed",
) {
  return Object.freeze({
    mode: "display" as const,
    components: Object.freeze([...names]),
    displayTemplate,
  });
}

/** Share the same allowlist across prompt generation, SSE and Display. */
export const displayPresets = Object.freeze({
  basic: preset(basic, "concise"),
  enhanced: preset(enhanced, "concise"),
  standard: preset(standardNames, "mixed"),
});

export type DisplayProfile = keyof typeof displayPresets;
