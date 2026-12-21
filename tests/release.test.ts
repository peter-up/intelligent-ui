import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { checkContents } from "../scripts/release-files";

test("source preflight rejects credentials in text and compressed SSE without printing them", () => {
  const example = "sk-" + "a".repeat(36);
  for (const [name, bytes] of [
    ["src/demo.ts", Buffer.from(example)],
    ["fixtures/billing.sse.gz", gzipSync(example)],
  ] as const) {
    assert.throws(
      () => checkContents(name, bytes),
      (err: Error) =>
        err.message.includes(name) && !err.message.includes(example),
    );
  }
  assert.doesNotThrow(() =>
    checkContents(".env.example", Buffer.from("OPENAI_API_KEY=\nPORT=5173")),
  );
  assert.throws(() =>
    checkContents(".env.example", Buffer.from("OPENAI_API_KEY=dummy")),
  );
});
