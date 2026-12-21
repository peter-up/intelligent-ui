import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { z } from "zod";
import {
  parseDisplay,
  parseDisplayWithDiagnostics as parse,
  DisplayParser,
} from "@intelligent-ui/react/display";
import {
  defineComponent,
  standardNames,
  type VNode,
} from "@intelligent-ui/react/protocol";
import { promptFor } from "@intelligent-ui/react/server";

const archive = (study: string) =>
  JSON.parse(
    gunzipSync(
      readFileSync("benchmarks/archive/" + study + ".json.gz"),
    ).toString(),
  );
const sources = (study: string) =>
  new Map<number, string>(
    archive(study)
      .files["outputs.jsonl"].trim()
      .split("\n")
      .map((line: string) => {
        const r = JSON.parse(line);
        return [r.index, r.source];
      }),
  );
const everyday = sources("everyday"),
  mixed = sources("mixed");
const group =
  '<CheckBoxGroup name="gear"><CheckBoxItem label="Map" name="map" description="Paper"/></CheckBoxGroup>';
const wrap = (s: string) => "<Checklist>" + s + "</Checklist>";

test("Recovered archived screens equal strict canonical trees across chunk boundaries", () => {
  for (const i of [50, 65, 98, 158, 292, 359]) {
    const raw = (i > 160 ? mixed : everyday).get(i)!;
    const wrapper = raw.startsWith("<Checklist>");
    const expected = parseDisplay(
      raw
        .replace(/^<Checklist>|<\/Checklist>$/g, "")
        .replace(/< (Form|Card)\b/, "<$1"),
    );
    assert.throws(() => parseDisplay(raw));
    const result = parse(raw, { components: standardNames });
    assert.deepEqual(result.tree, expected);
    assert.deepEqual(result.diagnostics, []);
    assert.equal(result.repairs.length, 1);
    const repair = result.repairs[0];
    assert.equal(repair.code, wrapper ? "unwrap" : "tag-space");
    assert.equal(
      repair.component,
      wrapper ? "CheckBoxGroup" : i > 160 ? "Card" : "Form",
    );
    assert.deepEqual(repair.path, [i > 160 ? 1 : 0]);
    assert.equal(repair.line, i > 160 ? 3 : 1);
    assert.equal(repair.column, 1);
    const parser = new DisplayParser({ components: standardNames });
    for (const c of raw) parser.write(c).snapshot();
    assert.deepEqual(parser.finish(), expected);
    assert.deepEqual(parser.finish(), expected);
    assert.deepEqual(parser.repairs, result.repairs);
  }
});
test("Keep valid FollowUpBlock actions even in an explicit single-choice poll request", () => {
  const source = everyday.get(30)!;
  const m = JSON.parse(archive("everyday").files["manifest.json"]);
  assert.equal(standardNames.length, 70);
  assert.equal(promptFor({ mode: "display" }), m.systems.first);
  const request = m.questions.find(
    (q: { name: string }) => q.name === "poll",
  ).prompt;
  const result = parse(source, { request, components: standardNames });
  assert.deepEqual(result, {
    tree: parseDisplay(source),
    diagnostics: [],
    repairs: [],
  });
  const block = result.tree[0] as VNode;
  assert.equal(block.type, "FollowUpBlock");
  assert.deepEqual(
    (block.children as VNode[]).map((n) => [n.type, n.props.text]),
    ["Chess", "Trivia", "Karaoke"].map((s) => ["FollowUpItem", s]),
  );
});
test("Whitespace repair is bounded, position-aware and isolated from code and math", () => {
  const source =
    '## List\n\n  <  Card>\n<\tTextContent text="A > B"/>\n</ Card>';
  const r = parse(source);
  assert.deepEqual(
    r.tree,
    parseDisplay('## List\n\n  <Card>\n<TextContent text="A > B"/>\n</Card>'),
  );
  assert.deepEqual(
    r.repairs.map((x) => [x.line, x.column, x.before, x.after]),
    [
      [3, 3, "<  Card", "<Card"],
      [4, 1, "<\tTextContent", "<TextContent"],
      [5, 1, "</ Card", "</Card"],
    ],
  );
  assert.throws(() => parseDisplay("<Card></ Card>"));
  for (const s of [
    "1 < 2 and 4 > 3",
    "x < Card > y",
    "a < b",
    "x < Form",
    "x < y < z",
    "`< Form>`",
    "```jsx\n< Card></ Card>\n<Checklist>stuff</Checklist>\n```",
    "\\< Card>",
    "\\(x < y\\)",
    "< Unknown>",
    "<https://example.com>",
  ]) {
    const out = parse(s);
    assert.deepEqual(out.repairs, [], s);
    assert.deepEqual(out.diagnostics, [], s);
    assert.deepEqual((out.tree[0] as VNode).children, [s]);
  }
});
test("A wrapper must be explicitly declared, unregistered, balanced and attribute-free with one valid direct child", () => {
  for (const bad of [
    wrap(""),
    wrap("text" + group),
    wrap(group + group),
    wrap('<Button label="Send"/>'),
    wrap('<CheckBoxGroup name="x"><Missing/></CheckBoxGroup>'),
    wrap(group).replace("Checklist>", 'Checklist id="a">'),
    '<Checklist onClick="x">' + group + "</Checklist>",
    "<Checklist>" + group,
    "<Widget>" + group + "</Widget>",
    '< Form onClick="x"></Form>',
    '< Card><Button label="Send"/>',
  ]) {
    const r = parse(bad);
    assert.deepEqual(r.repairs, [], bad);
    assert.ok(r.diagnostics.length, bad);
    assert.equal((r.tree[0] as VNode).type, "#error", bad);
  }
  for (const components of [[], ["CheckBoxGroup"], ["CheckBoxItem"]]) {
    const r = parse(wrap(group), { components });
    assert.deepEqual(r.repairs, []);
    assert.ok(r.diagnostics.length);
  }
  const denied = parse('< Form name="x"><Button label="Send"/></Form>', {
    components: ["Button"],
  });
  assert.deepEqual(denied.repairs, []);
  assert.equal((denied.tree[0] as VNode).type, "#error");
  const keyGroup = group.replace('name="gear"', 'name="gear" key="k"');
  const duplicate = parse(keyGroup + wrap(keyGroup));
  assert.ok(
    duplicate.diagnostics.some((d) => d.includes("Duplicate sibling key")),
  );
  assert.deepEqual(duplicate.repairs, []);
});
test("No controls leak from provisional wrappers. Forks and failed candidates are independent", () => {
  const p = new DisplayParser().write("<Checklist>" + group);
  assert.equal((p.snapshot()[0] as VNode).type, "#loading");
  assert.equal(
    (p.fork().write("bad</Checklist>").finish()[0] as VNode).type,
    "#error",
  );
  assert.deepEqual(p.write("</Checklist>").finish(), parseDisplay(group));
  const prefix = new DisplayParser().write("<  Fo");
  const good = prefix.fork().write('rm name="f"></ Form>');
  assert.deepEqual(good.finish(), parseDisplay('<Form name="f"></Form>'));
  assert.deepEqual(prefix.write("od >").finish(), parseDisplay("<  Food >"));
});
test("Host-declared wrappers work without expanding the catalog. A registered wrapper takes precedence", () => {
  const decl = {
    display: true,
    description: "Example",
    props: z.object({}),
    example: "<Note/>",
  };
  assert.throws(() =>
    defineComponent({
      ...decl,
      name: "BadWrap",
      normalize: { transparentWrappers: ["div"] },
    }),
  );
  const note = defineComponent({
    ...decl,
    name: "Note",
    normalize: { transparentWrappers: ["NoteContainer"] },
  });
  const checklist = defineComponent({ ...decl, name: "Checklist" });
  try {
    assert.deepEqual(
      parse("<NoteContainer><Note/></NoteContainer>").tree,
      parseDisplay("<Note/>"),
    );
    assert.deepEqual(parse(wrap(group)), {
      tree: parseDisplay(wrap(group)),
      diagnostics: [],
      repairs: [],
    });
    const denied = parse(wrap(group), { components: standardNames });
    assert.equal((denied.tree[0] as VNode).type, "#error");
    assert.deepEqual(denied.repairs, []);
  } finally {
    checklist.unregister();
    note.unregister();
  }
});
