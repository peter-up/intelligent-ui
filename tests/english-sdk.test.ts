import test from "node:test";
import assert from "node:assert/strict";
import { getEncoding } from "js-tiktoken";
import { promptFor } from "../packages/react/src/server/prompt";
import { playgroundExamples } from "../packages/react/src/protocol/catalog/reference";
import { standardNames } from "@intelligent-ui/react/protocol";
import {
  variants,
  renderer,
  variantPrompts,
  studyLayout,
} from "../benchmarks/openui/variants";
import { SCENARIOS, systems } from "../benchmarks/openui/catalog";

test("Default SDK instructions and examples are English and preserve caller text", () => {
  for (const mode of ["display", "interactive"] as const)
    for (const verbosity of [
      undefined,
      "minimal",
      "compact",
      "detailed",
    ] as const)
      for (const components of [
        undefined,
        standardNames,
        ["button", "stat"],
        [],
      ]) {
        const system = promptFor({ mode, verbosity, components });
        assert.doesNotMatch(system, /\p{Script=Han}/u);
      }
  assert.doesNotMatch(JSON.stringify(playgroundExamples()), /\p{Script=Han}/u);
  assert.match(
    promptFor({ mode: "display", displayActions: { open: "打开详情" } }),
    /打开详情/,
  );
});

test("English prompt treatments cover all 70 components and use Display exclusively", () => {
  const enc = getEncoding("o200k_base");
  const prompts = variantPrompts();
  assert.equal(prompts.full, systems.display);
  assert.equal(prompts.compact, prompts.full.replace(/ — .+$/gm, ""));
  assert.equal(
    prompts.minimal,
    prompts.compact.split("\n\nExample (dashboard):")[0],
  );
  assert.equal(standardNames.length, 70);
  assert.deepEqual(
    variants.map((v) => enc.encode(prompts[v], [], []).length),
    [2605, 1686, 1199, 1062, 635],
  );
  for (const key of variants) {
    assert.equal(renderer(key), "display");
    assert.doesNotMatch(prompts[key], /\p{Script=Han}/u);
    for (const name of standardNames)
      assert.match(prompts[key], new RegExp("\\b" + name + "\\b"));
  }
  const plan = SCENARIOS.flatMap(() =>
    variants.flatMap((format) => Array.from({ length: 4 }, () => ({ format }))),
  );
  assert.deepEqual(
    studyLayout({ plan, systems: prompts, experiment: "display-prompts" })
      .selected,
    variants,
  );
  assert.throws(() =>
    studyLayout({
      plan: plan.slice(1),
      systems: prompts,
      experiment: "display-prompts",
    }),
  );
});

test("Standard display templates identify the required attributes of each individual tag", () => {
  for (const verbosity of ["compact", "minimal"] as const) {
    const text = promptFor({
      mode: "display",
      components: standardNames,
      displayTemplate: "preferred",
      verbosity,
    });
    for (const contract of playgroundExamples().filter((x) =>
      standardNames.some((n) => n === x.name),
    )) {
      const signature = text
        .split("\n")
        .find(
          (line) =>
            line === contract.name || line.startsWith(contract.name + "("),
        );
      assert.ok(signature, contract.name);
      for (const field of contract.fields.filter((f) => f.required)) {
        assert.ok(
          signature.includes(field.name),
          contract.name + "." + field.name,
        );
      }
    }
    assert.match(
      text,
      /Form → <Form name="signup"><FormControl.*<Buttons items=/,
    );
    assert.match(text, /Table → <Table columns=/);
    assert.match(text, /PieChart → <PieChart labels=.*values=/);
    assert.doesNotMatch(
      text,
      /submit=|End nested fields|never both|Use type="action"|PieChart → Slice|Prefer shorthand/,
    );
  }
});

test("SDK comparison isolates the two revised templates and accepts only a balanced 368-response plan", () => {
  const prompts = variantPrompts();
  const selected = ["sdk-minimal", "sdk-compact"] as const;
  const systems = {
    "sdk-minimal": prompts["sdk-minimal"],
    "sdk-compact": prompts["sdk-compact"],
  };
  const plan = Array.from({ length: 184 }, () =>
    selected.map((format) => ({ format })),
  ).flat();
  const manifest = { experiment: "display-prompts", plan, systems };
  assert.deepEqual(studyLayout(manifest).selected, selected);
  assert.throws(() => studyLayout({ ...manifest, plan: plan.slice(1) }));
  assert.throws(() =>
    studyLayout({
      ...manifest,
      plan: plan.map(() => ({ format: "sdk-minimal" as const })),
    }),
  );
  for (const k of selected)
    assert.equal(
      systems[k],
      promptFor({
        mode: "display",
        components: standardNames,
        displayTemplate: "preferred",
        verbosity: k === "sdk-minimal" ? "minimal" : "compact",
      }),
    );
});
