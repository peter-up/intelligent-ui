import assert from "node:assert/strict";
import { join } from "node:path";
import { blind } from "./evidence";
const id = process.argv[2];
assert.match(id, /^[0-9TZ-]+$/);
const dir = join(process.env.IUI_REPLAY_ROOT ?? "output/bench-v1", id);
const pending = blind(dir, id, process.argv.includes("--partial"));
console.log(
  pending.length,
  "rendered candidates for rubric review in",
  dir + "/review/blind.json",
);
