import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const sdkFix = process.argv[2] === "sdk" && process.argv[3] === "--fixed";
const fixed =
  sdkFix || (process.argv[2] === "prompts" && process.argv[3] === "--fixed");
const dailyFix = process.argv[2] === "daily" && process.argv[3] === "--fixed";
const root = fixed || dailyFix ? "output/replay-fixed" : "output/replay";
const patch = fixed
  ? JSON.parse(
      readFileSync(
        sdkFix
          ? "benchmarks/archive/sdk-review.json"
          : "benchmarks/archive/display-review.json",
        "utf8",
      ),
    )
  : null;
const env = { ...process.env, OPENAI_API_KEY: "", IUI_REPLAY_ROOT: root };
const requested = process.argv.slice(2);
if (fixed || dailyFix) requested.splice(1, 1);
assert.ok(
  requested.length === 0 ||
    (requested.length === 1 &&
      [
        "138",
        "552",
        "920",
        "prompts",
        "sdk",
        "sdk-v2",
        "abc",
        "mixed",
        "daily",
      ].includes(requested[0])),
  "Usage: node replay.mjs [138|552|920|prompts|sdk|sdk-v2|abc|mixed|daily] [--fixed]",
);
for (const count of requested.length
  ? requested
  : [
      "138",
      "552",
      "920",
      "prompts",
      "sdk",
      "sdk-v2",
      "abc",
      "mixed",
      "daily",
    ]) {
  const { id, files, expected } = JSON.parse(
    gunzipSync(
      readFileSync("benchmarks/archive/" + count + ".json.gz"),
    ).toString(),
  );
  assert.match(id, /^[0-9TZ-]+$/);
  const syntax =
    count === "mixed"
      ? JSON.parse(
          readFileSync("benchmarks/archive/syntax-review.json", "utf8"),
        ).mixed
      : null;
  if (syntax) {
    const reference = JSON.parse(
      gunzipSync(
        readFileSync("benchmarks/archive/syntax-replay.json.gz"),
      ).toString(),
    ).mixed;
    assert.equal(reference.id, id);
    Object.assign(expected, reference.expected);
  }
  const reviewPatch = syntax ?? patch;
  if (reviewPatch) {
    assert.equal(id, reviewPatch.id);
    const keys = JSON.parse(files["blind.json"]);
    const decisions = "rendered/decisions.jsonl";
    const current = new Map(
      files[decisions]
        .trim()
        .split("\n")
        .map((line) => {
          const d = JSON.parse(line);
          return [d.key, d];
        }),
    );
    for (const {
      index,
      previousPass = false,
      ...review
    } of reviewPatch.reviews) {
      assert.equal(keys[index], review.key);
      assert.equal(current.get(review.key)?.pass ?? false, previousPass);
      if (review.browserPass === false) {
        assert.equal(review.pass, false);
        assert.ok(current.delete(review.key));
      } else current.set(review.key, review);
    }
    files[decisions] = Array.from(
      current.values(),
      (x) => JSON.stringify(x) + "\n",
    ).join("");
  }
  const daily = count === "daily";
  const dir = root + "/" + id;
  mkdirSync(dir + "/rendered", { recursive: true });
  for (const file of [
    "manifest.json",
    "outputs.jsonl",
    "started.jsonl",
    ...(daily ? [] : ["blind.json", "rendered/decisions.jsonl"]),
    ...(count === "552" ? ["verdicts.jsonl"] : []),
  ]) {
    writeFileSync(dir + "/" + file, files[file]);
  }
  console.log("Replaying", id);
  for (const task of daily
    ? ["visual", "daily-actions", "daily-report"]
    : ["review", "visual", "visual-report"])
    execFileSync(
      process.execPath,
      [
        "node_modules/tsx/dist/cli.mjs",
        "benchmarks/openui/" + task + ".ts",
        id,
        ...(daily ? [dailyFix ? "--fixed" : "--archived-v3"] : []),
        ...(task === "visual" &&
        !sdkFix &&
        !daily &&
        count !== "sdk-v2" &&
        count !== "abc" &&
        count !== "mixed"
          ? [fixed || count === "sdk" ? "--archived-v2" : "--archived"]
          : []),
      ],
      { env, stdio: "inherit" },
    );
  for (const name of daily
    ? ["summary.csv", "results.csv"]
    : ["summary.csv", "bands.csv", "results.csv"]) {
    const actual = readFileSync(dir + "/rendered/" + name, "utf8");
    if (dailyFix) {
      assert.equal(
        createHash("sha256").update(actual).digest("hex"),
        JSON.parse(readFileSync("benchmarks/archive/daily-review.json", "utf8"))
          .sha256[name],
        "Daily replay changed " + name,
      );
      continue;
    }
    if (fixed) {
      assert.equal(
        createHash("sha256").update(actual).digest("hex"),
        patch.sha256[name],
        "Current display replay changed " + name,
      );
      continue;
    }
    // Older references predate the per-call systemTokens column. The
    // report validates counts from the archived prompts before we compare.
    const reference = expected[name];
    const comparable =
      daily || reference.split("\r\n", 1)[0].includes("systemTokens")
        ? actual
        : actual.replace(/,(?:systemTokens|"[0-9]+")(?=\r\n)/g, "");
    if (comparable !== reference) {
      writeFileSync(dir + "/expected-" + name, expected[name]);
      throw Error(
        "Compare " +
          dir +
          "/expected-" +
          name +
          " with " +
          dir +
          "/rendered/" +
          name,
      );
    }
  }
  console.log(
    "Matched all rows and totals. Open " + dir + "/rendered/index.html",
  );
}
