import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { test } from "node:test";
import assert from "node:assert/strict";
import { messages } from "../packages/react/src/protocol";
import { Engine } from "../packages/react/src/runtime/engine";
import { getQuickJS } from "quickjs-emscripten";
import type { AddressInfo } from "node:net";
import { examples } from "../apps/demo/src/server/examples";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

test(
  "模型接口 → 编译 → SSE → 状态上报 → 追问",
  { timeout: 15000 },
  async (t) => {
    let body = "";
    const upstream = createServer(async (req, res) => {
      body = "";
      for await (const chunk of req) body += chunk;
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (const content of [
        "{@body const [n,setN]=DIL.useState(7)}",
        "<button onClick={()=>setN(n+1)}>增加</button>",
        "\n\n总计 **{n}** 件。",
      ]) {
        res.write(
          "data: " +
            JSON.stringify({ choices: [{ delta: { content } }] }) +
            "\n\n",
        );
        await new Promise((r) => setTimeout(r, 65));
      }
      res.end("data: [DONE]\n\n");
    });
    upstream.listen(0, "127.0.0.1");
    await once(upstream, "listening");
    t.after(() => upstream.close());
    const endpoint =
      "http://127.0.0.1:" + (upstream.address() as AddressInfo).port;
    const server = spawn(
      process.execPath,
      ["--import", "tsx", "apps/demo/server.ts", "--production"],
      {
        env: {
          ...process.env,
          PORT: "0",
          OPENAI_API_KEY: "unit-test",
          IUI_STATE_INJECTION: "json",
          OPENAI_BASE_URL: endpoint,
        },
      },
    );
    t.after(() => {
      server.kill();
    });
    const [line] = await once(server.stdout, "data");
    const url = line.toString().trim();
    const post = (path: string, payload: unknown) =>
      fetch(url + "/api/" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    const e = new Engine(await getQuickJS());
    t.after(() => e.close());
    let clicked = false,
      visible = "";
    for await (const message of messages(
      await post("conversation", { question: "数量", stream: true }),
    )) {
      const p = message.metadata.model_dil_v2;
      if (!p) continue;
      const frame = e.run({ type: "install", program: p });
      const x = frame.tree[0];
      if (!clicked && typeof x === "object" && x.events.onClick) {
        assert.equal(message.status, "in_progress");
        e.run({ type: "event", target: x.events.onClick });
        clicked = true;
      }
      visible = JSON.stringify(frame.tree);
    }
    assert.ok(clicked);
    assert.match(visible, /"8"/);
    const response = await post("message/sample/dil/view_state", {
      updates: [{ scope: "root", state: { n: 8 } }],
    });
    assert.ok(response.ok);
    const followup = await post("conversation", {
      question: "目前数量",
      history: [
        { role: "user", content: "数量" },
        { role: "assistant", content: "共七件" },
      ],
      genui_state_snapshots: [{ message_id: "sample" }],
    });
    const wire = await followup.text();
    const first = JSON.parse(wire.split("data: ")[1].split("\n")[0]);
    const snapshot = first.v.message.metadata.modelRequest;
    assert.deepEqual(snapshot, JSON.parse(body));
    assert.deepEqual(
      snapshot.messages.map((m: { role: string }) => m.role),
      ["system", "user", "assistant", "user"],
    );
    assert.equal(wire.match(/"modelRequest"/g)?.length, 1);
    assert.doesNotMatch(wire, /unit-test|Authorization|Bearer /);
    const local = await post("conversation", { source: "<text>本地</text>" });
    assert.doesNotMatch(await local.text(), /modelRequest/);
    const template = await (await fetch(url + "/api/prompt")).json();
    assert.deepEqual(template, { system: snapshot.messages[0].content });

    const sentSnapshots = () =>
      JSON.parse(JSON.parse(body).messages.at(-1).content)
        .genui_state_snapshots;
    assert.deepEqual(sentSnapshots(), [
      { message_id: "sample", root: { n: 8 } },
    ]);
    // The local browser may still be waiting for the debounced view_state write.
    for (const [input, expected] of [
      [
        [{ message_id: "sample", root: { n: 9 } }],
        [{ message_id: "sample", root: { n: 9 } }],
      ],
      [
        [
          { id: "legacy", state: { n: 1 } },
          { id: "sample", state: { n: 11 } },
        ],
        [{ message_id: "sample", root: { n: 11 } }],
      ],
      [[{ id: "sample" }], [{ message_id: "sample", root: { n: 8 } }]],
      [[{ message_id: "sample" }, { message_id: "missing" }], []],
      [[], []],
    ]) {
      const response = await post("conversation", {
        question: "数量",
        genui_state_snapshots: input,
      });
      assert.equal(response.status, 200);
      await response.text();
      assert.deepEqual(sentSnapshots(), expected);
    }
    for (const invalid of [
      { message_id: "", root: {} },
      { message_id: "sample", root: null },
      { id: "old", root: {} },
      { message_id: "sample", state: {} },
    ]) {
      assert.equal(
        (
          await post("conversation", {
            question: "数量",
            genui_state_snapshots: [invalid],
          })
        ).status,
        400,
      );
    }
  },
);

test("模拟两个兼容模型端点的同一评测矩阵", { timeout: 15000 }, async (t) => {
  const calls = new Map<string, number>();
  const stub = createServer(async (req, res) => {
    let text = "";
    for await (const part of req) text += part;
    const { model, messages } = JSON.parse(text);
    const n = calls.get(model) ?? 0;
    calls.set(model, n + 1);
    const content = examples.find(
      (e) => e.id === ["bagels", "tasks", "sale", "time"][n],
    )?.source;
    if (!messages[0].content.includes("segmented-control") || !content)
      return res.writeHead(400).end();
    res.writeHead(200, { "content-type": "text/event-stream" });
    for (const chunk of [content.slice(0, 50), content.slice(50)])
      res.write(
        "data: " +
          JSON.stringify({ choices: [{ delta: { content: chunk } }] }) +
          "\n\n",
      );
    res.end(
      'data: {"choices":[],"usage":{"completion_tokens":120}}\n\ndata: [DONE]\n\n',
    );
  });
  stub.listen(0, "127.0.0.1");
  await once(stub, "listening");
  t.after(() => stub.close());
  const dir = mkdtempSync(join(tmpdir(), "iui-eval-"));
  const child = spawn(
    process.execPath,
    [
      resolve("node_modules/tsx/dist/cli.mjs"),
      "--tsconfig",
      resolve("tsconfig.json"),
      resolve("benchmarks/evaluate.ts"),
      "--live",
    ],
    {
      cwd: dir,
      env: {
        ...process.env,
        OPENAI_API_KEY: "mock",
        OPENAI_BASE_URL:
          "http://127.0.0.1:" + (stub.address() as AddressInfo).port,
        IUI_EVAL_MODELS: "mock-a,mock-b",
      },
    },
  );
  let logs = "";
  child.stdout.on("data", (x) => (logs += x));
  child.stderr.on("data", (x) => (logs += x));
  const [code] = await once(child, "exit");
  assert.equal(code, 0, logs.slice(-500));
  assert.deepEqual(
    [...calls],
    [
      ["mock-a", 4],
      ["mock-b", 4],
    ],
  );
});

test("评测保留时间单位，不把滑块值误判为可见答案", async () => {
  const { visible } = await import("../benchmarks/evaluation-text");
  const { compile } = await import("../packages/react/src/compiler");
  const vm = new Engine(await getQuickJS());
  try {
    const frame = vm.run({
      type: "install",
      program: compile('<slider value={13}/><metric value="21" unit=":00"/>'),
    });
    assert.equal(visible(frame.tree), "21:00");
  } finally {
    vm.close();
  }
});
