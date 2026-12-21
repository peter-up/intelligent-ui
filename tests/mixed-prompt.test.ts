import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { getEncoding } from "js-tiktoken";
import {
  promptFor,
  buildDisplayPrompt,
  prepareGeneration,
} from "@intelligent-ui/react/server";
import { parseDisplay, DisplayParser } from "@intelligent-ui/react/display";
import { standardNames, type VNode } from "@intelligent-ui/react/protocol";

const archive = JSON.parse(
  gunzipSync(readFileSync("benchmarks/archive/abc.json.gz")).toString(),
);
const original = JSON.parse(archive.files["manifest.json"]).systems.a as string;
const system = promptFor({ mode: "display" });
test("Default Display keeps A signatures and targets interaction and chart data, including in a real request body", () => {
  const start = "Props with ? are optional.";
  const suffix = original.slice(original.indexOf(start));
  assert.ok(system.endsWith(suffix));
  assert.match(system, /Default to Markdown/);
  assert.match(system, /controls for polls, checklists and forms/);
  assert.match(system, /nested Series with one number per label/);
  assert.match(system, /Embed live components directly/);
  assert.doesNotMatch(system, /Omit code fences|No fences/);
  assert.equal(system, buildDisplayPrompt());
  assert.equal(
    system,
    promptFor({ mode: "display", components: standardNames }),
  );
  const { request } = prepareGeneration(
    { mode: "display", key: "", url: "", model: "offline" },
    "A short update",
    [],
    [],
    new AbortController().signal,
  );
  assert.deepEqual(request.messages, [
    { role: "system", content: system },
    { role: "user", content: "A short update" },
  ]);
  assert.equal(getEncoding("o200k_base").encode(system).length, 1059);
  assert.equal(
    system,
    readFileSync("prompts/generated-display.txt", "utf8").trim(),
  );
});
test("Catalog filtering, legacy actions and explicit prompt selection stay separate", () => {
  const filtered = promptFor({
    mode: "display",
    components: ["Badge", "Card", "TextContent"],
  });
  assert.match(filtered, /Default to Markdown/);
  assert.doesNotMatch(
    filtered,
    /\b(?:Table|Form|FormControl|Heading|Buttons|Series|Col|TabItem)\b/,
  );
  assert.match(promptFor({ mode: "display", components: [] }), /Markdown only/);
  assert.match(
    promptFor({ mode: "display", displayTemplate: "compatibility" }),
    /^# Display mode/,
  );
  assert.match(
    promptFor({ mode: "display", displayActions: { order: "Open the order" } }),
    /order — Open the order/,
  );
  assert.equal(
    promptFor({ mode: "display", displayTemplate: "preferred" }),
    JSON.parse(archive.files["manifest.json"]).systems.c,
  );
});
test("Markdown before and after UI retains punctuation, escaped code, GFM and HTTPS links across chunks", () => {
  const before =
    "## Sales\n\n**Tea** & _coffee_ · [Report](https://example.org)\n\n";
  const card = '<Card><Select name="drink" options={["Tea","Coffee"]}/></Card>';
  const after =
    "\n\n- One\n- Two\n\n> Quote\n\n`<Badge/>`\n\n```tsx\n<Card/>\n```\n";
  const raw = before + card + after;
  const tree = parseDisplay(raw, false, {
    components: standardNames,
  }) as VNode[];
  assert.deepEqual(
    tree.map((x) => x.type),
    ["markdown", "Card", "markdown"],
  );
  assert.equal(tree[0].children[0], before);
  assert.equal(tree[2].children[0], after);
  assert.equal((tree[1].children[0] as VNode).children.length, 2);
  const parser = new DisplayParser({ components: standardNames, strict: true });
  for (const c of raw) {
    parser.write(c);
    parser.snapshot();
  }
  assert.deepEqual(parser.finish(), tree);
  assert.deepEqual(parser.diagnostics, []);
  assert.throws(
    () => parseDisplay("<p>Raw HTML</p>", false, { components: standardNames }),
    /Unsupported display tag/,
  );
});
