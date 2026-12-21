import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  DisplayParser,
  parseDisplay,
  parseDisplayWithDiagnostics as parse,
} from "@intelligent-ui/react/display";
import { standardNames, type VNode } from "@intelligent-ui/react/protocol";
import { promptFor } from "@intelligent-ui/react/server";
import changes from "../benchmarks/v1/renderer-review.json";
import { unpack } from "../benchmarks/v1/archive";
import { hash } from "../benchmarks/v1/plan";
import type { Raw } from "../benchmarks/openui/review";

const original = unpack();
const replies: Raw[] = original.files["outputs.jsonl"]
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l))
  .sort((a, b) => a.index - b.index);
const poll = replies[119].source;
const wrapped = '<|Card|><|TextContent text="A | B"/></|Card|>';
test("The malformed poll is recovered only after a full, valid and enabled tree arrives", () => {
  const canonical = poll
    .replaceAll("<|", "<")
    .replaceAll("</|", "</")
    .replaceAll("|>", ">");
  assert.equal(replies[119].brief, "poll");
  assert.throws(() => parseDisplay(poll), /Malformed/);
  const expected = parseDisplay(canonical);
  const result = parse(poll, { components: standardNames });
  assert.deepEqual(result.tree, expected);
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual(
    result.repairs.map((r) => r.code),
    ["tag-pipe"],
  );
  const parser = new DisplayParser({ components: standardNames });
  for (const ch of poll) {
    parser.write(ch);
    assert.deepEqual(parser.repairs, []);
    assert.ok(
      !JSON.stringify(parser.snapshot()).includes('"type":"RadioGroup"'),
    );
  }
  assert.deepEqual(parser.fork().finish(), expected);
  assert.deepEqual(parser.finish(), expected);
  assert.deepEqual(parser.finish(), expected);
  assert.deepEqual(parser.repairs, result.repairs);
  const disabled = parse(poll, {
    components: standardNames.filter((n) => n !== "RadioItem"),
  });
  assert.equal(disabled.repairs.length, 0);
  assert.equal((disabled.tree[0] as VNode).type, "markdown");
  assert.deepEqual(
    parse(wrapped).tree,
    parseDisplay('<Card><TextContent text="A | B"/></Card>'),
  );
});
test("Pipe recovery preserves prose, code, mixed delimiters and unsafe or incomplete markup as text", () => {
  for (const source of [
    "Example: " + wrapped,
    wrapped + " suffix",
    "`" + wrapped + "`",
    "```jsx\n" + wrapped + "\n```",
    "<|endoftext|>",
    wrapped + wrapped,
    poll.slice(0, -2),
    wrapped.replace("TextContent", "Missing"),
    wrapped.replace("text=", "onClick="),
    wrapped.replace('text="A | B"', "text={run()}"),
    wrapped.replace("A | B", "`code`"),
    '<|Card|><|Button label="Go"/><|Missing/></|Card|>',
    "<|Card|>ordinary words</|Card|>",
    '<|Card|><|Heading text="A"/></|Form></|Card|>',
  ]) {
    const r = parse(source);
    assert.deepEqual(r.repairs, [], source);
    assert.equal((r.tree[0] as VNode).type, "markdown");
    assert.deepEqual((r.tree[0] as VNode).children, [source]);
  }
  const valid =
    '<Card><FollowUpBlock><FollowUpItem text="Choose"/></FollowUpBlock></Card>';
  assert.deepEqual(
    parse(valid, { request: "Make a poll" }).tree,
    parseDisplay(valid),
  );
  assert.deepEqual(
    parse('<Card><TextContent text="A | B"/></Card>').repairs,
    [],
  );
});
test("Renderer review keeps the prompt, all 33 layout cases and the four separate failures", () => {
  const m = JSON.parse(original.files["manifest.json"]);
  assert.equal(m.systems.display, promptFor({ mode: "display" }));
  assert.equal(changes.id, original.id);
  const cases = changes.edits.filter((c) => c.kind === "header");
  assert.equal(cases.length, 33);
  assert.equal(
    new Set(cases.map((c) => original.report.rows[c.index].format)).size,
    5,
  );
  assert.deepEqual(
    cases.filter((c) => !c.passed).map((c) => c.index),
    [246, 479, 978, 1114],
  );
  for (const c of changes.edits) {
    const row = original.report.rows[c.index];
    assert.equal(c.key, row.key);
    assert.equal(row.pass, false);
  }
  const frozen: Record<string, string> = JSON.parse(
    gunzipSync(
      readFileSync("benchmarks/archive/v1-original.json.gz"),
    ).toString(),
  );
  for (const [file, source] of Object.entries(frozen))
    assert.equal(hash(source), m.freeze[file]);
});
test("Unrecoverable data omissions stay visible in archived SDK answers", () => {
  const game = parse(replies[1227].source);
  assert.ok(game.diagnostics.some((d) => d.includes("missing-series")));
  assert.equal(game.repairs.length, 0);
  for (const i of [477, 1101]) {
    const r = parse(replies[i].source);
    assert.deepEqual(r.tree, parseDisplay(replies[i].source));
    assert.deepEqual(r.repairs, []);
  }
});
