import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { hash, track, questionMap } from "./plan";
import { missing } from "../openui/evidence";
import type { Raw } from "../openui/review";
import type { RenderCheck } from "../openui/visual";

export type Check = RenderCheck & { index: number; width: number };
export const read = (p: string) => readFileSync(p, "utf8");
export function trials(dir: string): Raw[] {
  return read(join(dir, "outputs.jsonl"))
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((s) => JSON.parse(s))
    .sort((a, b) => a.index - b.index);
}
export const renderPath = (dir: string, i: number, w: number) =>
  join(dir, "rendered", i + "-" + w + ".json");
export function pair(dir: string, row: Raw) {
  return [1100, 390].map((w) => {
    const check: Check = JSON.parse(read(renderPath(dir, row.index, w)));
    assert.equal(check.index, row.index);
    assert.equal(check.width, w);
    assert.ok(
      existsSync(join(dir, "rendered", "images", row.index + "-" + w + ".jpg")),
    );
    return check;
  });
}
export function browserIssues(row: Raw, views: Check[]) {
  return [
    ...new Set(
      [
        row.problem,
        ...views.flatMap((c) => [
          ...c.issues,
          ...(c.tested && !c.clicked ? ["dispatch"] : []),
        ]),
      ].filter(Boolean),
    ),
  ].sort();
}
export const keyOf = (id: string, row: Raw) =>
  hash([id, row.index, row.source].join("/")).slice(0, 12);
export function blind(dir: string, id: string, partial = false) {
  const rows = trials(dir);
  const pending = [];
  const folder = join(dir, "review");
  mkdirSync(folder, { recursive: true });
  for (const r of rows) {
    if (
      partial &&
      ![390, 1100].every((w) => existsSync(renderPath(dir, r.index, w)))
    )
      continue;
    const views = pair(dir, r);
    if (browserIssues(r, views).length) continue;
    const q = questionMap.get(r.brief)!;
    const key = keyOf(id, r);
    const evidence = views.map((c) => ({
      text: c.content,
      summary: c.digest,
      controls: c.controls,
      opened: c.extra,
      numbered: c.numbered,
      charts: c.charts,
      tables: c.tables,
      clicked: c.clicked,
      gaps:
        track(r.brief) === "ui"
          ? missing(r.brief, c.content, c.controls, c.extra)
          : [],
    }));
    pending.push({
      key,
      brief: q.name,
      prompt: q.prompt,
      rubric: "rubric" in q ? q.rubric : q.prompt,
      desktop: evidence[0],
      mobile: evidence[1],
    });
  }
  pending.sort((a, b) => a.key.localeCompare(b.key));
  writeFileSync(join(folder, "blind.json"), JSON.stringify(pending, null, 2));
  return pending;
}
