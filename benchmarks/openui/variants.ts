import { everydayArms, type EverydayArm } from "../everyday/plan";
import assert from "node:assert/strict";
import { standardNames } from "@intelligent-ui/react/protocol";
import { promptFor } from "../../packages/react/src/server/prompt";
import { systems, names, layout, type Format } from "./catalog";

export const mixedArms = ["a", "mixed"] as const;
export const abcArms = ["a", "b", "c"] as const;
export const sdkVariants = ["sdk-minimal", "sdk-compact"] as const;
export const variants = [
  "full",
  "compact",
  "minimal",
  "sdk-minimal",
  "sdk-compact",
] as const;
const original = [
  "full",
  "compact",
  "minimal",
  "sdk-minimal",
  "names-only",
] as const;
export type Variant = (typeof variants)[number] | "names-only";
export type Arm =
  EverydayArm | "mixed" | Format | Variant | (typeof abcArms)[number];
export function renderer(arm: Arm): Format {
  return arm === "first" ||
    arm === "previous" ||
    arm === "mixed" ||
    (abcArms as readonly string[]).includes(arm) ||
    arm === "names-only" ||
    (variants as readonly string[]).includes(arm)
    ? "display"
    : (arm as Format);
}
export function studyLayout(manifest: {
  experiment?: string;
  plan: { format: Arm }[];
  systems: Record<string, string>;
}) {
  if (manifest.experiment === "everyday-display") {
    assert.deepEqual(Object.keys(manifest.systems), everydayArms);
    assert.equal(manifest.plan.length, everydayArms.length * 80);
    return {
      selected: everydayArms,
      promptStudy: true,
      repeats: 4,
      five: false,
    };
  }
  if (manifest.experiment === "mixed-display") {
    assert.equal(manifest.plan.length, 368);
    assert.deepEqual(Object.keys(manifest.systems), mixedArms);
    for (const key of mixedArms)
      assert.equal(manifest.plan.filter((x) => x.format === key).length, 184);
    return { selected: mixedArms, promptStudy: true, repeats: 4, five: false };
  }
  if (manifest.experiment === "daily-routing") {
    assert.equal(manifest.plan.length, 60);
    assert.ok(manifest.plan.every((x) => x.format === "display"));
    return {
      selected: ["display"] as const,
      promptStudy: true,
      repeats: 4,
      five: false,
    };
  }
  if (manifest.experiment === "prompt-abc") {
    assert.equal(manifest.plan.length, 552);
    assert.deepEqual(Object.keys(manifest.systems), abcArms);
    for (const arm of abcArms)
      assert.equal(manifest.plan.filter((p) => p.format === arm).length, 184);
    return { selected: abcArms, promptStudy: true, repeats: 4, five: false };
  }
  if (
    manifest.experiment === "display-prompts" &&
    manifest.plan.length === 368
  ) {
    assert.deepEqual(Object.keys(manifest.systems), sdkVariants);
    for (const v of sdkVariants)
      assert.equal(manifest.plan.filter((r) => r.format === v).length, 184);
    return {
      selected: sdkVariants,
      promptStudy: true,
      repeats: 4,
      five: false,
    };
  }
  const base = layout(manifest.plan.length);
  if (manifest.experiment === undefined) return { ...base, promptStudy: false };
  assert.equal(manifest.experiment, "display-prompts");
  assert.equal(manifest.plan.length, 920);
  const selected = Object.hasOwn(manifest.systems, "names-only")
    ? original
    : variants;
  assert.deepEqual(Object.keys(manifest.systems), selected);
  for (const v of selected)
    assert.equal(manifest.plan.filter((r) => r.format === v).length, 184);
  return { ...base, selected, promptStudy: true };
}
export function variantPrompts() {
  const full = systems.display;
  const cut = full.indexOf("\n\nExample (dashboard):");
  assert.ok(cut > 0);
  const signatures = full.slice(0, cut);
  assert.equal(
    signatures.split("\n").filter((s) => s.includes(" — ")).length,
    70,
  );
  const minimal = signatures.replace(/ — .+$/gm, "");
  const sdk = (verbosity: "minimal" | "compact") =>
    promptFor({
      mode: "display",
      components: standardNames,
      verbosity,
      displayTemplate: "preferred",
    });
  const prompts = {
    full,
    compact: minimal + full.slice(cut),
    minimal,
    "sdk-minimal": sdk("minimal"),
    "sdk-compact": sdk("compact"),
  };
  for (const prompt of Object.values(prompts))
    for (const name of names)
      assert.match(prompt, new RegExp("\\b" + name + "\\b"));
  return prompts;
}
