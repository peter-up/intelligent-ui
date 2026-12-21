import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createUIResponse, compileStream } from "@intelligent-ui/react/server";
import { messages, type Input } from "@intelligent-ui/react/protocol";
import {
  createUISession,
  type UIResult,
} from "../packages/react/src/runtime/session";
import { createApp } from "../apps/demo/src/server/app";
import { validateModelURL } from "../packages/react/src/server/http";
import { engine } from "./helpers";

test("Fetch API stream works with a plain iterable of DIL chunks", async () => {
  const res = createUIResponse(
    [
      "{@body const [n,setN]=DIL.useState(2)}",
      "<card><text>{n}</text>",
      "</card>",
    ],
    { intervalMs: 0 },
  );
  assert.match(res.headers.get("content-type")!, /text\/event-stream/);
  const vm = engine();
  let commits = 0;
  for await (const msg of messages(res)) {
    assert.equal(msg.metadata.modelRequest, undefined);
    if (!msg.metadata.model_dil_v2) continue;
    const frame = vm.run({
      type: "install",
      program: msg.metadata.model_dil_v2,
    });
    assert.equal(frame.state.n, 2);
    commits++;
  }
  assert.equal(commits, 4);
});

test("Cancellation closes the producer and errors are not echoed", async () => {
  let closed = false;
  async function* source() {
    try {
      yield "hello";
      yield "world";
    } finally {
      closed = true;
    }
  }
  const reader = createUIResponse(source()).body!.getReader();
  await reader.read();
  await reader.read();
  await reader.cancel();
  assert.ok(closed);
  async function* failed() {
    yield "ok";
    throw new Error("internal-test-message");
  }
  const text = await createUIResponse(failed()).text();
  assert.doesNotMatch(text, /internal-test-message|finished_successfully/);
  assert.match(text, /"failed"/);
  const chunks = compileStream(["ignored"], { signal: AbortSignal.abort() });
  assert.equal((await chunks.next()).done, true);
});

test("Session waits for the worker, finishes once and restores state only on first install", async () => {
  const sent: Input[] = [];
  const finished: UIResult[] = [];
  let onFlush!: () => void;
  const flushed = new Promise<void>((resolve) => {
    onFlush = resolve;
  });
  let idle!: (message: string) => void;
  let closed = 0;
  const session = createUISession(
    {
      initialState: { n: 5 },
      connect: async () =>
        createUIResponse(["first", "second"], { intervalMs: 0 }),
      onFinish: (r) => finished.push(r),
    },
    () => {},
    (listener) => {
      idle = listener.idle;
      return {
        send: (i) => sent.push(i),
        flush: onFlush,
        close: () => {
          closed++;
        },
      };
    },
  );
  await flushed;
  assert.equal(finished.length, 0);
  assert.deepEqual(
    sent.map((i) => (i.type === "install" ? i.state : null)),
    [{ n: 5 }, undefined, undefined],
  );
  idle("");
  idle("");
  assert.equal(finished.length, 1);
  assert.equal(finished[0].source, "firstsecond");
  session.close();
  session.close();
  assert.equal(closed, 1);
});

test("Demo API limits origins, rejects invalid JSON and keeps the key on the server", async (t) => {
  const server = createApp({
    key: "private-test-value",
    model: "demo",
    url: "http://127.0.0.1:1",
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const url = "http://127.0.0.1:" + address.port + "/api";
  const config = await fetch(url + "/config");
  assert.deepEqual(await config.json(), { model: "demo" });
  assert.equal(config.headers.get("cache-control"), "no-store");
  const denied = await fetch(url + "/config", {
    headers: { origin: "https://example.org" },
  });
  assert.equal(denied.status, 403);
  const invalid = await fetch(url + "/conversation", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: '{"private-test-value":',
  });
  assert.equal(invalid.status, 400);
  assert.doesNotMatch(await invalid.text(), /private-test-value|SyntaxError/);
  assert.equal(
    validateModelURL("http://localhost:1234/v1/"),
    "http://localhost:1234/v1",
  );
  assert.throws(() => validateModelURL("http://example.org/v1"));
  assert.throws(() => validateModelURL("https://example.org/v1?key=example"));
});
