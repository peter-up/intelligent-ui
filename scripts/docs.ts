import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  buildPrompt,
  buildDisplayPrompt,
} from "../packages/react/src/server/prompt";
import {
  describeChildren,
  describeShorthand,
} from "../packages/react/src/protocol/catalog/children";
import { displayPresets } from "../packages/react/src/protocol/catalog/presets";
import { base } from "../packages/react/src/protocol/catalog/schemas";
import {
  playgroundExamples,
  promptSignature as signature,
  describeFields,
} from "../packages/react/src/protocol/catalog/reference";

const examples = playgroundExamples();
const common = describeFields(base).filter((field) => field.name !== "bind");
const shared = new Set(common.map(signature));
const inline = (values: string[]) =>
  values.map((x) => "`" + x + "`").join(", ") || "None";
function formatProps(names: string[]) {
  if (![...shared].every((n) => names.includes(n))) return inline(names);
  const extra = names.filter((n) => !shared.has(n));
  return extra.length ? "Shared props plus " + inline(extra) : "Shared props";
}
const sections = [...new Set(examples.map((x) => x.category))].map((group) => {
  const entries = examples.filter((e) => e.category === group);
  return [
    "## " + group,
    ...entries.map(
      ({
        name,
        description,
        fields,
        events,
        binding,
        example,
        display,
        children,
        shorthand,
      }) =>
        [
          "### " + name,
          description +
            " · [Run example](http://127.0.0.1:5173/#playground/" +
            name +
            ")",
          name === "button"
            ? "In Display mode use action with value or params. defineAction validates structured parameters. In Interactive mode use onClick or onPress."
            : display
              ? "Display mode accepts literal props only."
              : "Interactive mode only.",
          "**Props**  " + formatProps(fields.map(signature)),
          "**Children**  " + (describeChildren(children) || "None"),
          ...(shorthand
            ? ["**Shorthand**  " + inline([describeShorthand(shorthand)])]
            : []),
          "**Events**  " + inline(events.map(signature)),
          ...(binding
            ? ["**Binding**  " + inline([binding.prop, binding.event])]
            : []),
          "```mdx\n" + example + "\n```",
        ].join("\n\n"),
    ),
  ].join("\n\n");
});
const docs =
  [
    "# DIL component reference",
    "Generated from the [component definitions](../packages/react/src/protocol/catalog/index.ts). Run `npm run generate` to refresh the prompts, documentation and Playground.",
    "" +
      examples.length +
      " public tags. Props show recommended generation types. Runtime schemas can accept additional values. A trailing `?` marks an optional prop. Events with a `void` argument take no value. Binding fields support the `bind` shorthand.",
    "[Using DIL](dil.md) · [Adding components](development.md) · [Playground manifest](playground.json) · [Interactive prompt](../prompts/generated.txt) · [Display prompt](../prompts/generated-display.txt)",
    "## Shared props",
    inline(common.map(signature)),
    "The validator accepts the shared props where indicated. Each component view determines how to render them.",
    ...sections,
  ].join("\n\n") + "\n";
const artifacts = {
  "docs/components.md": docs,
  "docs/playground.json": JSON.stringify(examples, null, 2) + "\n",
  "prompts/generated.txt": buildPrompt() + "\n",
  "prompts/generated-display-minimal.txt":
    buildDisplayPrompt(undefined, { verbosity: "minimal" }) + "\n",
  "prompts/generated-interactive-minimal.txt":
    buildPrompt(undefined, "interactive", undefined, { verbosity: "minimal" }) +
    "\n",
  "prompts/generated-display-typed.txt":
    buildDisplayPrompt(undefined, { displayTemplate: "typed" }) + "\n",
  "prompts/generated-display-basic.txt":
    buildDisplayPrompt(undefined, displayPresets.basic) + "\n",
  "prompts/generated-display-enhanced.txt":
    buildDisplayPrompt(undefined, displayPresets.enhanced) + "\n",
  "prompts/generated-display.txt": buildDisplayPrompt() + "\n",
};
const check = process.argv.includes("--check");
for (const [file, expected] of Object.entries(artifacts)) {
  if (existsSync(file) && readFileSync(file, "utf8") === expected) continue;
  if (check) throw Error(file + " is out of date. Run npm run generate");
  writeFileSync(file, expected);
}
console.log(
  "Updated " +
    examples.length +
    " component definitions, prompts, docs and Playground examples",
);
if (check) {
  const pages = [
    "README.md",
    "README.zh-CN.md",
    "CONTRIBUTING.md",
    "NOTICE.md",
    "SECURITY.md",
    "CHANGELOG.md",
    "RESEARCH.md",
    "REPRODUCE.md",
    "packages/react/README.md",
    "prompts/README.md",
    ...readdirSync("docs")
      .filter((x) => x.endsWith(".md"))
      .map((x) => "docs/" + x),
  ];
  for (const page of pages) {
    const markdown = readFileSync(page, "utf8");
    for (const [, href] of markdown.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      if (/^(https?:|#)/.test(href)) continue;
      if (!existsSync(resolve(dirname(page), href.split("#")[0])))
        throw Error(page + " has a broken link to " + href);
    }
  }
  console.log("Checked " + pages.length + " documents for broken local links");
}
