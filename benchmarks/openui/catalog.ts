import { extraPrompt, convertExtra, type Extra } from "./extended";
import { parseOpen, parseA2 } from "./native";
import assert from "node:assert/strict";

import {
  ComponentRegistry,
  generatePrompt,
  StreamingParser,
} from "@mdocui/core";
import type { z } from "zod";
import { reference } from "../../packages/react/src/protocol/catalog/reference";
import { standardContracts } from "../../packages/react/src/protocol/catalog/standard";
import { parseDisplay } from "@intelligent-ui/react/display";
import { signature } from "../../packages/react/src/components/reference";
import publicCatalog from "../../third_party/generative-ui-bench/catalog/public-catalog.json";
import {
  CATALOG,
  type PropType,
} from "../../third_party/generative-ui-bench/protocols/jsonrender/catalog";
import {
  systemPrompt,
  userPrompt,
} from "../../third_party/generative-ui-bench/protocols/jsonrender/prompt";
import { evaluate } from "../../third_party/generative-ui-bench/protocols/jsonrender/validator";
import {
  SCENARIOS,
  type Brief,
} from "../../third_party/generative-ui-bench/briefs/briefs";
export { SCENARIOS, type Brief, CATALOG };
export const formats = ["display", "mdocui", "json-render"] as const;
export const allFormats = [...formats, "openui", "a2ui"] as const;
export type Format = (typeof allFormats)[number];
export function layout(count: number) {
  const five = count === 230 || count === 920;
  const selected = five ? allFormats : formats;
  const repeats = count / (SCENARIOS.length * selected.length);
  assert.ok(repeats === 1 || repeats === 4, "Unexpected benchmark size");
  return { selected, repeats, five };
}
assert.deepEqual(CATALOG, publicCatalog);
export const names = Object.keys(CATALOG);
assert.equal(names.length, 70);
assert.equal(SCENARIOS.length, 46);

export const nested = (name: string, p: PropType) =>
  name === "children" || p.t === "ref" || p.t === "refs";
export const slots = (name: string) =>
  CATALOG[name].props.filter(([k, v]) => nested(k, v));
const md = new ComponentRegistry({ coerce: false });
export const schemas = new Map<string, z.ZodObject>();
const signatures = standardContracts.map((entry) => {
  const { name, description } = entry;
  const props =
    name === "Badge" ? entry.props.omit({ tone: true }) : entry.props;
  schemas.set(name, props);
  const kids = slots(name);
  md.register({
    name,
    props,
    description,
    children: kids.length ? "any" : "none",
  });
  const fields = reference(entry).fields.map(signature);
  return name + "(" + fields.join(", ") + ") — " + description;
});
const jsonSystem: string = systemPrompt();
export const examples = jsonSystem
  .split(/Example \((?:dashboard|form)\):\n/)
  .slice(1)
  .map((t) =>
    t
      .split("\n")
      .filter((l) => l.startsWith("{"))
      .join("\n"),
  );
assert.equal(examples.length, 2);
export function convert(
  example: string,
  format: "mdocui" | "display" | Extra,
  ordered = false,
) {
  if (format === "openui" || format === "a2ui")
    return convertExtra(example, format);
  const lines = example.split("\n").map((l) => JSON.parse(l));
  const elements = Object.fromEntries(
    lines.slice(1).map((x) => [x.path.split("/")[2], x.value]),
  );
  function visit(id: string, indent: string): string {
    const { type, props, children = [] } = elements[id];
    const content: string[] = [...children];
    const attrs: string[] = [];
    const entries = Object.entries(props);
    if (ordered && type === "Form")
      entries.sort(
        ([a], [b]) => Number(a === "buttons") - Number(b === "buttons"),
      );
    for (const [k, v] of entries) {
      if (slots(type).some(([n]) => n === k)) {
        content.push(...(Array.isArray(v) ? v : ([v] as string[])));
        continue;
      }
      const raw = JSON.stringify(v);
      attrs.push(
        k +
          "=" +
          (format === "display" && typeof v !== "string"
            ? "{" + raw + "}"
            : raw),
      );
    }
    const tag = [type, ...attrs].join(" ");
    const jsx = format === "display";
    if (!content.length)
      return indent + (jsx ? "<" + tag + "/>" : "{% " + tag + " /%}");
    return [
      indent + (jsx ? "<" + tag + ">" : "{% " + tag + " %}"),
      ...content.map((c) => visit(c, indent + "  ")),
      indent + (jsx ? "</" + type + ">" : "{% /" + type + " %}"),
    ].join("\n");
  }
  return visit(lines[0].value, "");
}
const shared =
  "Produce a single complete screen, one Card root, with realistic sample content covering every numbered requirement. Only use the case-sensitive catalog below. All required fields must be present. Use exact enum values. Express component-valued fields by directly nesting components, not by literal IDs or objects. In Form nest the FormControl fields followed by Buttons. Use no code fences or surrounding prose.";
// Preserve Markdown. The stock COMPOSITION block hard-codes a different
// lowercase catalog. Replace that block only, using equivalent shared examples.
export function mdocPromptV1() {
  const generated = generatePrompt(md, {
    additionalRules: [
      "Use the exact case-sensitive component names and enum values shown above. Nest child tags directly. Arrays use JSON syntax. Provide one numeric value per chart label. Forms contain FormControl tags followed by Buttons. Use working controls for interactions.",
    ],
    examples: examples.map((s) => convert(s, "mdocui", true)),
  });
  const start = generated.indexOf("## COMPOSITION"),
    end = generated.indexOf("## STREAMING GUIDELINE");
  assert.ok(start > 0 && end > start);
  return (
    generated.slice(0, start) +
    "## COMPOSITION\nNest components with body content using the listed tags.\n\n" +
    generated.slice(end)
  );
}
const manual = generatePrompt(md)
  .split("## COMPOSITION")[0]
  .replace(
    "Write natural markdown prose. Embed UI components using Markdoc tag syntax.",
    "Use Markdoc tag syntax.",
  )
  .trim();
function withExamples(format: "display" | "mdocui") {
  const syntax =
    format === "display"
      ? "Use static JSX tags. Quote strings; numbers, booleans and JSON arrays go in braces. Use no scripts or expressions. Leaf tags must self-close. ? denotes an optional field.\n" +
        signatures.join("\n")
      : manual;
  return [
    shared,
    syntax,
    "Example (dashboard):",
    convert(examples[0], format),
    "Example (form):",
    convert(examples[1], format),
  ].join("\n\n");
}
export const systems: Record<Format, string> = {
  display: withExamples("display"),
  mdocui: withExamples("mdocui"),
  "json-render": jsonSystem,
  openui: extraPrompt("openui", examples),
  a2ui: extraPrompt("a2ui", examples),
};
export const user = (f: Format, b: Brief): string =>
  f === "json-render" ? userPrompt(b.prompt) : b.prompt;
export function preflight() {
  for (const sample of examples) {
    assert.ok(evaluate(sample).complete);
    for (const [format, parse] of [
      ["openui", parseOpen],
      ["a2ui", parseA2],
    ] as const)
      assert.equal(parse(convert(sample, format)).type, "Card");
    const tree = parseDisplay(convert(sample, "display"), false, {
      components: names,
    });
    assert.equal(tree.length, 1);
    const p = new StreamingParser({ knownTags: new Set(names) });
    p.write(convert(sample, "mdocui"));
    p.flush();
    assert.deepEqual(p.getMeta().errors, []);
  }
}
