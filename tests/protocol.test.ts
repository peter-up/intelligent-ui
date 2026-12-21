import { test } from "node:test";
import assert from "node:assert/strict";
import { events, applyDelta } from "../packages/react/src/protocol";
test("SSE 跨 UTF-8 字节拆包和批量补丁", async () => {
  const raw = new TextEncoder().encode(
    'event: delta\r\ndata: {"o":"add","v":{"a":["你"]}}\r\n\r\ndata: {"o":"patch","v":[{"p":"/a/0","o":"append","v":"好"},{"p":"/a/-","o":"add","v":"!"}]}\n\ndata: [DONE]\n\n',
  );
  const root = {};
  for await (const event of events(
    new Response(
      new ReadableStream({
        start(controller) {
          for (const b of raw) controller.enqueue(Uint8Array.of(b));
          controller.close();
        },
      }),
    ),
  ))
    applyDelta(root, event);
  assert.deepEqual(root, { a: ["你好", "!"] });
  assert.throws(() =>
    applyDelta(root, { p: "/__proto__/oops", o: "add", v: true }),
  );
});
