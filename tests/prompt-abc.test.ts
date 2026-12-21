import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { z } from "zod";
import {
  defineComponent,
  standardNames,
  standardContracts,
} from "@intelligent-ui/react/protocol";
import { parseDisplay } from "@intelligent-ui/react/runtime";
import { promptFor } from "@intelligent-ui/react/server";
import { classify } from "../benchmarks/openui/modality";
import { dailyBriefs } from "../benchmarks/openui/daily";
import { mixedArms, studyLayout, abcArms } from "../benchmarks/openui/variants";

function archive(name: string) {
  const { id, files } = JSON.parse(
    gunzipSync(
      readFileSync("benchmarks/archive/" + name + ".json.gz"),
    ).toString(),
  );
  const rows = files["outputs.jsonl"]
    .trim()
    .split("\n")
    .map((s: string) => JSON.parse(s));
  return { id, rows, m: JSON.parse(files["manifest.json"]) };
}
test("A/B/C isolates the three Minimal treatments and preserves A/B answers and usage", () => {
  const { m, rows } = archive("abc");
  assert.deepEqual(studyLayout(m).selected, abcArms);
  assert.equal(rows.length, 552);
  for (const [arm, name] of [
    ["a", "sdk"],
    ["b", "sdk-v2"],
  ]) {
    const original = archive(name);
    assert.equal(m.sources[arm], original.id);
    assert.deepEqual(m.questions, original.m.questions);
    assert.equal(m.systems[arm], original.m.systems["sdk-minimal"]);
    for (const row of rows) {
      if (row.format !== arm) continue;
      const { sourceIndex, ...rest } = row;
      const previous = original.rows.find(
        (r: { index: number }) => r.index === sourceIndex,
      );
      assert.deepEqual(
        { ...rest, index: sourceIndex, format: "sdk-minimal" },
        previous,
      );
    }
  }
  for (const key of abcArms) {
    const trials = m.plan.filter(
      (task: { format: string }) => task.format === key,
    );
    assert.equal(trials.length, 184);
    for (const q of m.questions)
      assert.deepEqual(
        trials
          .filter((t: { brief: string }) => t.brief === q.name)
          .map((t: { repeat: number }) => t.repeat),
        [1, 2, 3, 4],
      );
  }
});
test("C sends one tested spelling per component and no global syntax preference", () => {
  const s = promptFor({
    mode: "display",
    components: standardNames,
    displayTemplate: "preferred",
  });
  assert.equal(s, archive("abc").m.systems.c);
  assert.equal(standardContracts.length, 70);
  for (const c of standardContracts) {
    assert.ok(c.prompt);
    if (c.prompt.example)
      assert.equal(
        (
          parseDisplay(c.prompt.example, false, {
            components: standardNames,
          })[0] as { type: string }
        ).type,
        c.name,
      );
  }
  assert.doesNotMatch(
    s,
    /End nested fields|Prefer shorthand|submit=|PieChart → Slice|Use type="action"|never both/,
  );
  assert.match(s, /Form → <Form name="signup">/);
  assert.match(s, /Table → <Table columns=/);
  assert.doesNotMatch(
    promptFor({ mode: "display", components: ["Form", "Input"] }),
    /Buttons|FormControl|signup/,
  );
  assert.doesNotMatch(
    promptFor({ mode: "display", components: ["Table", "Col"] }),
    /<Col /,
  );
});
test("A custom prompt selects the example without restricting either runtime spelling", () => {
  const spec = {
    name: "ItemPicker",
    display: true,
    description: "A set of options",
    props: z.object({}),
    example: '<ItemPicker><Label text="Tea"/></ItemPicker>',
    children: { kind: "collection", accept: ["Label"] } as const,
    shorthand: {
      kind: "items",
      prop: "options",
      item: "Label",
      fields: ["text"],
      stringFields: ["text"],
    } as const,
  };
  const short = '<ItemPicker options={["Tea"]}/>';
  for (const preferred of ["shorthand", "composed"] as const) {
    const c = defineComponent({
      ...spec,
      prompt: {
        preferred,
        example: preferred === "shorthand" ? short : spec.example,
      },
    });
    try {
      const sys = promptFor({
        mode: "display",
        components: ["ItemPicker", "Label"],
      });
      assert.ok(sys.includes(c.prompt!.example!));
      assert.ok(
        !sys.includes(preferred === "shorthand" ? spec.example : short),
      );
      assert.deepEqual(parseDisplay(spec.example), parseDisplay(short));
    } finally {
      c.unregister();
    }
  }
});

test("The mixed benchmark replays A exactly and preserves the common generation prompt across both archives", () => {
  const { m, rows } = archive("mixed");
  const chat = archive("daily");
  const sdk = archive("sdk");
  assert.deepEqual(studyLayout(m).selected, mixedArms);
  assert.equal(m.sources.a, sdk.id);
  assert.equal(m.systems.a, sdk.m.systems["sdk-minimal"]);
  assert.equal(m.systemTokens.mixed, 1068);
  assert.match(m.systems.mixed, /Use Markdown for ordinary text/);
  assert.equal(chat.m.systems.display, m.systems.mixed);
  assert.deepEqual(m.questions, sdk.m.questions);
  assert.deepEqual(
    chat.m.questions,
    dailyBriefs.map((b) => ({ ...b, jsonUser: b.prompt })),
  );
  for (const k of [
    "model",
    "temperature",
    "reasoning_effort",
    "max_completion_tokens",
  ]) {
    assert.equal(m[k], sdk.m[k]);
    assert.equal(chat.m[k], m[k]);
  }
  for (const row of rows) {
    if (row.format !== "a") continue;
    const { sourceIndex, ...rest } = row;
    assert.deepEqual(
      { ...rest, index: sourceIndex, format: "sdk-minimal" },
      sdk.rows.find((r: { index: number }) => r.index === sourceIndex),
    );
  }
  assert.equal(rows.length, 368);
  assert.equal(chat.rows.length, 60);
  for (const group of [{ m, rows }, chat]) {
    for (const arm of Object.keys(group.m.systems)) {
      for (const q of group.m.questions) {
        const trials = group.rows.filter(
          (r: { brief: string; format: string }) =>
            r.brief === q.name && r.format === arm,
        );
        assert.deepEqual(
          trials.map((r: { repeat: number }) => r.repeat).sort(),
          [1, 2, 3, 4],
        );
        if (arm !== "a")
          for (const r of trials) {
            assert.ok(
              !r.problem && r.prompt_tokens > 0 && r.completion_tokens > 0,
            );
            assert.doesNotMatch(r.source, /\p{Script=Han}/u);
          }
      }
    }
  }
});
test("Only live top-level components count for daily routing", () => {
  assert.equal(classify("Just text."), "markdown");
  assert.equal(classify("- [ ] Passport"), "markdown");
  assert.equal(classify("```jsx\n<Card />\n```"), "markdown");
  assert.equal(classify('<Card><TextContent text="Brief"/></Card>'), "ui");
  assert.equal(
    classify('## Poll\n\n<Card><TextContent text="Brief"/></Card>'),
    "mixed",
  );
  assert.equal(classify(""), "invalid");
});
