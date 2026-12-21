import { test } from "node:test";
import assert from "node:assert/strict";
import { usage } from "../benchmarks/openui/adoption";
test("count model-written shorthand, never generated children, fenced code or recovery-only aliases", () => {
  const source = [
    "```jsx",
    "<Button>Example</Button>",
    "```",
    '  <Form name="signup" submit="Save">',
    '<Select name="s" label="Size" options={["S","L"]}/>',
    "</Form>",
    "<Heading>Title</Heading>",
    '<Button label="Close"/>',
  ].join("\n");
  const { items, damaged } = usage(source);
  assert.equal(damaged, false);
  assert.deepEqual(
    items.map((x) => [x.name, x.line, x.column, x.attempt, x.accepted]),
    [
      ["Form", 4, 3, true, true],
      ["Select", 5, 1, true, true],
      ["Button", 8, 1, false, false],
    ],
  );
});
test("mark conflicts without discarding independent valid child syntax", () => {
  const { items } = usage(
    '<Form name="subscribe" submit="Send"><Buttons items={["Send"]}/></Form><Table columns={["A"]} rows={[[1,2]]}/>',
  );
  assert.deepEqual(
    items.map((x) => [x.attempt, x.accepted]),
    [
      [true, false],
      [true, true],
      [true, false],
    ],
  );
});
