import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { parseHTML } from "linkedom";
import {
  Display,
  DisplayParser,
  ShadcnProvider,
  parseDisplay,
  parseDisplayWithDiagnostics,
} from "@intelligent-ui/react/display";
import { normalizeTree, type VNode } from "@intelligent-ui/react/protocol";
import { displayLabel } from "../packages/react/src/adapters/shadcn/label";

function render(source: string, encoding?: "literal" | "entities") {
  const html = renderToStaticMarkup(
    <ShadcnProvider labelEncoding={encoding}>
      <Display source={source} />
    </ShadcnProvider>,
  );
  return parseHTML("<html><body>" + html + "</body></html>").document.body;
}

test("plain labels decode a single layer and never become markup", () => {
  const body = render(
    '<Card><CardHeader title="Cafe &amp; Kitchen" subtitle="A &amp;amp; B"/><Heading text="&lt;img src=x&gt;"/><Badge text="A &#38; B"/><ListBlock><ListItem title="P&amp;L" subtitle="Q1 &amp; Q2"/></ListBlock></Card>',
  );
  assert.ok(body.textContent?.includes("Cafe & Kitchen"));
  assert.ok(body.textContent?.includes("A &amp; B"));
  assert.ok(body.textContent?.includes("<img src=x>"));
  assert.equal(body.querySelector("img"), null);
  assert.ok(body.textContent?.includes("A & B"));
  assert.ok(body.textContent?.includes("P&L"));
  assert.ok(body.textContent?.includes("Q1 & Q2"));
  assert.equal(
    displayLabel("A & B &#x26; &#39; &quot; &apos; &#10;"),
    "A & B & ' \" ' \n",
  );
  for (const unchanged of [
    "&#0;",
    "&#8238;",
    "R&D",
    "&amp",
    "&madeup;",
    "&#xD800;",
    "&amp=3",
  ])
    assert.equal(displayLabel(unchanged), unchanged);
});
test("table text, option labels and action labels are separate from raw data and keys", () => {
  const source =
    '<Card><Table><Col label="Q&amp;A" data={["Arts &amp; Sciences"]}/></Table><Select name="a&amp;b"><SelectItem label="Acme &amp; Co" value="x&amp;y"/></Select><Button label="Save &amp; exit" action={["a&amp;b"]}/><InlineCode code="&amp;"/><CodeBlock codeString="&lt;script&gt;" language="text"/></Card>';
  const body = render(source);
  assert.equal(body.querySelector("th")?.textContent, "Q&A");
  assert.equal(body.querySelector("td")?.textContent, "Arts & Sciences");
  assert.equal(body.querySelector("select")?.getAttribute("name"), "a&amp;b");
  const option = body.querySelector("option:last-child");
  assert.equal(option?.getAttribute("value"), "x&amp;y");
  assert.equal(option?.textContent, "Acme & Co");
  assert.equal(body.querySelector("button")?.textContent, "Save & exit");
  assert.deepEqual(
    Array.from(body.querySelectorAll("code"), (e) => e.textContent),
    ["&amp;", "&lt;script&gt;"],
  );
  const { tree, repairs } = parseDisplayWithDiagnostics(source);
  assert.deepEqual(repairs, []);
  const children = (tree[0] as VNode).children as VNode[];
  assert.deepEqual(children[2].props.action, ["a&amp;b"]);
  assert.equal(children[2].props.label, "Save &amp; exit");
  assert.equal(
    render(source, "literal").querySelector("td")?.textContent,
    "Arts &amp; Sciences",
  );
});
test("text and alias repairs are explicit, local, stream-safe and idempotent", () => {
  for (const [source, target, code] of [
    ["<Label>Checking</Label>", '<Label text="Checking"/>', "child-text"],
    ["<Badge>Running</Badge>", '<Badge text="Running"/>', "child-text"],
    ["<Heading>Revenue</Heading>", '<Heading text="Revenue"/>', "child-text"],
    [
      '<Series name="Revenue" values={[1,2]}/>',
      '<Series category="Revenue" values={[1,2]}/>',
      "prop-alias",
    ],
    [
      '<Col header="Product" data={["Tea"]}/>',
      '<Col label="Product" data={["Tea"]}/>',
      "prop-alias",
    ],
  ]) {
    assert.throws(() => parseDisplay(source));
    const parser = new DisplayParser();
    for (const c of source) {
      parser.write(c);
      parser.snapshot();
    }
    const result = parser.finish();
    assert.deepEqual(result, parseDisplay(target));
    assert.deepEqual(
      parser.repairs.map((r) => r.code),
      [code],
    );
    assert.equal(normalizeTree(result).tree, result);
    assert.deepEqual(normalizeTree(result).repairs, []);
  }
  for (const source of [
    '<Label text="">Other</Label>',
    '<Badge text="x">Other</Badge>',
    '<Series category="A" name="B" values={[1]}/>',
    '<Col label="A" header="B" data={["x"]}/>',
  ]) {
    const result = parseDisplayWithDiagnostics(source);
    assert.deepEqual(result.tree, parseDisplay(source));
    assert.deepEqual(result.repairs, []);
  }
  for (const invalid of [
    "<Label/>",
    "<Heading>  </Heading>",
    '<Label><Badge text="unexpected"/></Label>',
    '<Series name="Revenue"/>',
    '<Col header="Product"/>',
    "<Form/>",
    "<Select/>",
  ]) {
    const r = parseDisplayWithDiagnostics(invalid);
    assert.ok(r.diagnostics.length);
    assert.deepEqual(r.repairs, []);
  }
});
