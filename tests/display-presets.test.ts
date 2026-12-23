import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getEncoding } from "js-tiktoken";
import { z } from "zod";
import {
  displayPresets,
  messages,
  standardNames,
  defineComponent,
  type VNode,
} from "@intelligent-ui/react/protocol";
import { parseDisplay, DisplayParser } from "@intelligent-ui/react/display";
import {
  createUIResponse,
  promptFor,
  prepareGeneration,
} from "@intelligent-ui/react/server";
import { withProfile } from "../apps/demo/src/server/profile";
import { displayExample } from "../apps/demo/src/examples/display";
const { basic, enhanced, standard } = displayPresets;
const model = { model: "mock", key: "", url: "" };
const chart = '<BarChart labels={["A","B"]} values={[2,3]}/>';
test("Display presets use one explicit catalog for prompts, streams and rendering", async () => {
  const encoder = getEncoding("o200k_base");
  assert.deepEqual(standard.components, standardNames);
  assert.ok(basic.components.every((n) => enhanced.components.includes(n)));
  for (const [profile, size, tokens] of [
    ["basic", 8, 158],
    ["enhanced", 16, 273],
    ["standard", 70, 1059],
  ] as const) {
    const p = displayPresets[profile];
    assert.equal(p.mode, "display");
    assert.equal(new Set(p.components).size, size);
    const prompt = promptFor(p);
    assert.equal(encoder.encode(prompt).length, tokens);
    assert.equal(
      prompt,
      readFileSync(
        "prompts/generated-display" +
          (profile === "standard" ? "" : "-" + profile) +
          ".txt",
        "utf8",
      ).trim(),
    );
    for (const name of standardNames)
      assert.equal(
        prompt
          .split("\n")
          .some(
            (s) =>
              s === name ||
              s.startsWith(name + "(") ||
              s.startsWith(name + " > "),
          ),
        p.components.includes(name),
        name,
      );
    const { request } = prepareGeneration(
      { ...model, ...p },
      "Update",
      [],
      [{ message_id: "old", root: { n: 3 } }],
      new AbortController().signal,
    );
    assert.deepEqual(request.messages, [
      { role: "system", content: prompt },
      { role: "user", content: "Update" },
    ]);
    const demo = displayExample(profile) ?? chart;
    const parser = new DisplayParser({ ...p, strict: true });
    for (const char of demo) parser.write(char).snapshot();
    assert.deepEqual(parser.finish(), parseDisplay(demo, false, p));
    const response = createUIResponse([demo], p);
    for await (const message of messages(response)) {
      assert.equal(message.metadata.source_format, "display");
      assert.deepEqual(message.metadata.components, p.components);
      assert.equal(message.metadata.model_dil_v2, undefined);
    }
  }
  assert.equal(promptFor(standard), promptFor({ mode: "display" }));
});
test("Basic uses Markdown tables and Enhanced keeps data children within its scope", () => {
  assert.equal(
    (parseDisplay("| A | B |\n|---|---|\n| 2 | 3 |", false, basic)[0] as VNode)
      .type,
    "markdown",
  );
  assert.throws(() => parseDisplay(chart, false, basic), /Unsupported/);
  const tree = parseDisplay(chart, false, enhanced)[0] as VNode;
  assert.equal((tree.children[0] as VNode).type, "Series");
  for (const p of [basic, enhanced]) {
    assert.throws(() => parseDisplay("<Table/>", false, p), /Unsupported/);
    assert.throws(() =>
      parseDisplay('<Button label="X" onClick={run()}/>', false, p),
    );
    assert.doesNotMatch(
      promptFor(p),
      /\b(?:Form|FormControl|Table|Select|Heading)\b/,
    );
  }
  const restricted = withProfile(
    { ...model, components: ["Card", "Slider"] },
    "basic",
    "display",
  );
  assert.deepEqual(restricted.components, ["Card"]);
  assert.doesNotMatch(
    promptFor({ ...restricted, mode: "display" }),
    /CardHeader|Slider/,
  );
  assert.equal(
    withProfile(model, "enhanced", "interactive").components,
    undefined,
  );
});
test("Custom components stay opt-in with either reduced catalog", () => {
  const c = defineComponent({
    name: "ParcelSummary",
    display: true,
    description: "Package destination",
    props: z.object({ city: z.string() }),
    example: '<ParcelSummary city="Rome"/>',
  });
  try {
    for (const p of [basic, enhanced]) {
      assert.doesNotMatch(promptFor(p), /ParcelSummary/);
      assert.throws(() => parseDisplay(c.example, false, p));
      const extended = { ...p, components: [...p.components, c.name] };
      assert.match(promptFor(extended), /ParcelSummary\(city:string\)/);
      assert.equal(
        (parseDisplay(c.example, false, extended)[0] as VNode).type,
        c.name,
      );
    }
  } finally {
    c.unregister();
  }
});
