import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  rmSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { everydayPage } from "../everyday/page";
import { dailyPage } from "../openui/daily-page";
import type { Trial } from "./shared";
import { usage } from "../openui/adoption";
import dailyReview from "../archive/daily-review.json";
import changes from "../archive/display-review.json";
import sdkChanges from "../archive/sdk-review.json";
import { checkContents } from "../../scripts/release-files";

const root = "output/benchmark-data/";
rmSync(root, { recursive: true, force: true });
mkdirSync(root + "data", { recursive: true });
const checksum: string[] = [];
const save = (name: string, data: string | Buffer) => {
  writeFileSync(root + name, data);
  checksum.push(createHash("sha256").update(data).digest("hex") + "  " + name);
};
copyFileSync(
  "third_party/generative-ui-bench/LICENSE-DATA.md",
  root + "LICENSE-DATA.md",
);
const replayFile = "benchmarks/archive/syntax-replay.json.gz";
const references = readFileSync(replayFile);
checkContents(replayFile, references);
const syntax = JSON.parse(gunzipSync(references).toString());
for (const count of [
  138,
  552,
  920,
  "prompts",
  "sdk",
  "sdk-v2",
  "abc",
  "mixed",
]) {
  const file = "benchmarks/archive/" + count + ".json.gz";

  const bytes = readFileSync(file);
  checkContents(file, bytes);
  const archive = JSON.parse(gunzipSync(bytes).toString());
  const { id, files } = archive;
  const { summary, expected } = count === "mixed" ? syntax.mixed : archive;
  assert.equal(summary.id, id);
  if (count === "mixed")
    save("mixed-original-results.csv", archive.expected["results.csv"]);
  const { systems, questions, plan, model, systemTokens } = JSON.parse(
    files["manifest.json"],
  );
  const originals = files["outputs.jsonl"]
    .trim()
    .split("\n")
    .map((s: string) => JSON.parse(s))
    .sort((a: { index: number }, b: { index: number }) => a.index - b.index);
  const [header, ...lines] = expected["results.csv"].trim().split(/\r?\n/);
  const keys = header.split(",");
  assert.equal(
    lines.length,
    count === "abc"
      ? 552
      : count === "mixed" || count === "sdk" || count === "sdk-v2"
        ? 368
        : count === "prompts"
          ? 920
          : count,
  );
  const trials = lines.map((line: string, index: number) => {
    const cells = Array.from(line.matchAll(/"((?:[^"]|"")*)"/g), (m) =>
      m[1].replaceAll('""', '"'),
    );
    assert.equal(cells.length, keys.length);
    const data = Object.fromEntries(
      keys.map((k: string, i: number) => [k, cells[i]]),
    );
    assert.equal(+data.index, index);
    assert.equal(data.format, originals[index].format);
    assert.equal(data.brief, plan[index].brief);
    const patch =
      count === "prompts" ? changes : count === "sdk" ? sdkChanges : undefined;
    const update = patch?.reviews.find((row) => row.index === index);
    if (update) {
      assert.equal(id, patch?.id);
      assert.equal(update.brief, data.brief);
      assert.equal(
        data.passed === "true",
        "previousPass" in update && update.previousPass === true,
      );
    }
    save("data/" + count + "-" + index + ".txt", originals[index].source);
    return {
      ...plan[index],
      index,
      update: update && {
        pass: update.pass,
        note: update.note,
        browserPass: !("browserPass" in update && update.browserPass === false),
      },
      adoption:
        count === "abc" || count === "sdk-v2" || count === "sdk"
          ? usage(originals[index].source)
          : undefined,
      strict: data.strict === "true",
      clean: data.clean === "true",
      pass: data.passed === "true",
      issues: data.issues,
      reason: data.reason,
      input: +data.input,
      output: +data.output,
      firstMs: +data.firstMs,
      cached: +data.cached,
      ms: +data.totalMs,
      repairs: +data.repairs || 0,
    };
  });
  save(
    "data/" + count + ".json",
    JSON.stringify({
      id,
      model,
      batch: String(count),
      systemTokens,
      questions,
      systems,
      trials,
      ...summary,
    }),
  );
  for (const name of ["summary", "results", "bands"]) {
    const csv = expected[name + ".csv"];
    const lines = csv.trimEnd().split("\r\n");
    if (!lines[0].includes("systemTokens")) {
      const pos = lines[0]
        .replace(/^\uFEFF/, "")
        .split(",")
        .indexOf("format");
      lines[0] += ",systemTokens";
      for (let i = 1; i < lines.length; i++) {
        const f = lines[i].split(",")[pos].replaceAll('"', "");
        assert.ok(systemTokens[f]);
        lines[i] += "," + JSON.stringify(String(systemTokens[f]));
      }
    }
    save(count + "-" + name + ".csv", lines.join("\r\n") + "\r\n");
  }
  if (count === "abc") {
    const rows = trials.map((t: Trial) => {
      const tags = t.adoption!.items;
      return [
        t.format,
        t.index,
        originals[t.index].sourceIndex,
        t.brief,
        t.repeat,
        t.pass,
        t.clean,
        t.strict,
        systemTokens[t.format],
        t.input,
        t.cached,
        t.output,
        t.firstMs,
        t.ms,
        tags.length,
        tags.filter((x) => x.attempt).length,
        tags.filter((x) => x.accepted).length,
        t.adoption!.damaged,
        tags
          .filter((x) => x.attempt)
          .map(
            (x) =>
              x.name + "@" + x.line + ":" + x.column + (x.accepted ? "" : "!"),
          )
          .join(" "),
      ]
        .map((v) => JSON.stringify(String(v)))
        .join(",");
    });
    save(
      "abc-adoption.csv",
      "\uFEFFarm,index,sourceIndex,brief,round,passed,browser,strict,system,input,cached,output,firstMs,totalMs,eligibleTags,attempted,accepted,scanWarning,locations\r\n" +
        rows.join("\r\n") +
        "\r\n",
    );
  }
  save("archive-" + count + ".json.gz", bytes);
}
// Pair original requests by task, prompt and repeat, not by network completion order.
const [oldRun, newRun] = ["sdk", "sdk-v2"].map(
  (key) =>
    JSON.parse(readFileSync(root + "data/" + key + ".json", "utf8")) as {
      questions: unknown[];
      trials: Trial[];
      systemTokens: Record<string, number>;
    },
);
assert.deepEqual(oldRun.questions, newRun.questions);
const paired = newRun.trials.map((t) => {
  const o = oldRun.trials[t.index];
  assert.deepEqual(
    [t.brief, t.repeat, t.format],
    [o.brief, o.repeat, o.format],
  );
  const items = t.adoption!.items;
  return {
    index: t.index,
    brief: t.brief,
    round: t.repeat,
    prompt: t.format,
    previousTask: o.pass,
    previousRerender: o.update?.pass ?? o.pass,
    newTask: t.pass,
    previousBrowser: o.clean,
    newBrowser: t.clean,
    oldSystem: oldRun.systemTokens[t.format],
    newSystem: newRun.systemTokens[t.format],
    oldInput: o.input,
    newInput: t.input,
    oldCached: o.cached,
    newCached: t.cached,
    oldOutput: o.output,
    newOutput: t.output,
    oldFirstMs: o.firstMs,
    newFirstMs: t.firstMs,
    oldTotalMs: o.ms,
    newTotalMs: t.ms,
    eligibleTags: items.length,
    attempted: items.filter((x) => x.attempt).length,
    accepted: items.filter((x) => x.accepted).length,
    scanWarning: t.adoption!.damaged,
    shorthandLocations: items
      .filter((x) => x.attempt)
      .map(
        (x) => x.name + "@" + x.line + ":" + x.column + (x.accepted ? "" : "!"),
      )
      .join(" "),
  };
});
save(
  "sdk-comparison.csv",
  "\uFEFF" +
    [
      Object.keys(paired[0]).join(","),
      ...paired.map((row) =>
        Object.values(row)
          .map((v) => JSON.stringify(String(v)))
          .join(","),
      ),
    ].join("\r\n") +
    "\r\n",
);
{
  const file = "benchmarks/archive/daily.json.gz";
  const bytes = readFileSync(file);
  checkContents(file, bytes);
  const { id, expected, summary, files } = JSON.parse(
    gunzipSync(bytes).toString(),
  );
  assert.equal(summary.rows.length, 60);
  assert.match(id, /^[0-9TZ-]+$/);
  save("daily-summary.csv", expected["summary.csv"]);
  save("daily-results.csv", expected["results.csv"]);
  save("archive-daily.json.gz", bytes);
  const fixedDir = "output/replay-fixed/" + id + "/rendered/";
  const fixed =
    existsSync(fixedDir + "results.csv") &&
    dailyReview.id === id &&
    createHash("sha256")
      .update(readFileSync(fixedDir + "results.csv"))
      .digest("hex") === dailyReview.sha256["results.csv"];
  const dir = "output/replay/" + id + "/rendered/";
  const images =
    existsSync(dir + "results.csv") &&
    readFileSync(dir + "results.csv", "utf8") === expected["results.csv"];
  const originals = files["outputs.jsonl"]
    .trim()
    .split("\n")
    .map((s: string) => JSON.parse(s))
    .sort((a: { index: number }, b: { index: number }) => a.index - b.index);
  save(
    "daily.html",
    dailyPage(
      summary,
      JSON.parse(files["manifest.json"]),
      originals,
      images ? dir : undefined,
      false,
      fixed ? "daily-fixed.html" : undefined,
    ),
  );
  if (fixed) {
    save(
      "daily-fixed.html",
      dailyPage(
        JSON.parse(readFileSync(fixedDir + "summary.json", "utf8")),
        JSON.parse(files["manifest.json"]),
        originals,
        fixedDir,
        true,
        "daily.html",
      ),
    );
    save("daily-fixed-results.csv", readFileSync(fixedDir + "results.csv"));
  }
}
{
  const file = "benchmarks/archive/everyday.json.gz";
  const bytes = readFileSync(file);
  checkContents(file, bytes);
  const {
    id,
    files,
    expected: original,
  } = JSON.parse(gunzipSync(bytes).toString());
  const { summary, expected } = syntax.everyday;
  assert.equal(summary.id, id);
  save("everyday-original-results.csv", original["results.csv"]);
  assert.match(id, /^[0-9TZ-]+$/);
  const dir = "output/replay-everyday/" + id + "/rendered/";
  const verified =
    existsSync(dir + "results.csv") &&
    readFileSync(dir + "results.csv", "utf8") === expected["results.csv"];
  const answers = files["outputs.jsonl"]
    .trim()
    .split("\n")
    .map((s: string) => JSON.parse(s))
    .sort((a: { index: number }, b: { index: number }) => a.index - b.index);
  save(
    "everyday.html",
    everydayPage(
      summary,
      JSON.parse(files["manifest.json"]),
      answers,
      verified ? dir : undefined,
    ),
  );
  save("archive-everyday.json.gz", bytes);
  for (const name of ["summary.csv", "results.csv"])
    save("everyday-" + name, expected[name]);
}
writeFileSync(root + "SHA256SUMS.txt", checksum.join("\n") + "\n");
