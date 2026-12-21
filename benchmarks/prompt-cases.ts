import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import {
  ComponentRegistry,
  allDefinitions,
  generatePrompt,
} from "@mdocui/core";
import { z } from "zod";
import { promptFor } from "@intelligent-ui/react/server";
import { formats, reports, type Format } from "./comparison";

export const groups = ["native", "budget"] as const;
export type Group = (typeof groups)[number];
export const components = ["card", "stat", "button"];
const display = {
  mode: "display" as const,
  components,
  displayActions: { details: "View details" },
};
export const registry = new ComponentRegistry().registerAll(
  allDefinitions.filter((d) => components.includes(d.name)),
);
export const jsonComponents = {
  card: {
    props: z.object({ title: z.string() }),
    slots: ["default"],
    description: "Card with a title and child components",
  },
  stat: {
    props: z.object({ label: z.string(), value: z.string() }),
    slots: [],
    description: "A labeled metric",
  },
  button: {
    props: z.object({ label: z.string() }),
    slots: [],
    events: ["press"],
    description: "Press to trigger an action",
  },
};
const catalog = defineCatalog(schema, {
  components: jsonComponents,
  actions: { details: { params: z.object({}), description: "View details" } },
});

// Keep native generators untouched. Equalize the other two prompts to the
// measured length of Display minimal. Never truncate a schema or pad a prompt.
export const budget = 123;
export const systems: Record<Group, Record<Format, string>> = {
  native: {
    display: promptFor(display),
    mdocui: generatePrompt(registry),
    "json-render": catalog.prompt(),
  },
  budget: {
    display:
      promptFor({ ...display, verbosity: "minimal" }) +
      " Use the requested labels, values and units. Never invent missing data. Close all tags.",
    mdocui:
      generatePrompt(registry, { verbosity: "minimal" }) +
      '\n\n{% tag attr="value" /%} or {% card %}…{% /card %}. Action: details',
    "json-render":
      'Output only SpecStream JSONL, one JSON Patch per line. First {"op":"add","path":"/root","value":"r"}, then add each /elements/ID with value {"type":"card","props":{"title":"…"},"children":["s"]}. Reference children by ID in order. Leaf children: []. Only card(title:string), stat(label:string,value:string), button(label:string). Button action on the element: "on":{"press":{"action":"details"}}. Use literal props. No fences or prose. Keep all labels, values and units in the requested language. Do not invent missing data.',
  },
};

// Pair each task, alternate which group goes first and rotate the format order.
export function* schedule() {
  for (const [i, task] of reports.entries()) {
    for (let j = 0; j < formats.length; j++) {
      const format = formats[(i + j) % formats.length];
      for (const group of (i + j) % 2 ? [...groups].reverse() : groups)
        yield { group, format, task };
    }
  }
}
