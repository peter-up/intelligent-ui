import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compile } from "../packages/react/src/compiler";
import { gunzipSync } from "node:zlib";
import { messages } from "../packages/react/src/protocol";
import { engine, flatten, find } from "./helpers";
const fixture = (name: string) =>
  readFileSync("fixtures/genui-" + name, "utf8");
const source = fixture("source.dil.md");
for (const mode of ["本地编译", "公开编译产物"]) {
  test(mode + " → 计费总览、渠道、试扣、审计、恢复", () => {
    const e = engine();
    const program = compile(source);
    if (mode === "公开编译产物") {
      program.code = fixture("compiled.js.txt");
      program.constants = JSON.parse(fixture("constants.json"));
    }
    let f = e.run({ type: "install", program });
    assert.deepEqual(f.state, {
      tab: "overview",
      period: "7",
      channel: "all",
      incident: false,
      model: "balanced",
      turns: 8000,
      retry: 5,
      rewards: 15,
      wallet: 250,
      ledger: [],
      message: "",
      search: "",
      statusFilter: "all",
      riskOnly: false,
      selectedAudit: "EVT-1042",
    });
    function change(type: string, value: string | number | boolean, i = 0) {
      const target = find(f, type, i).events.onChange;
      assert.ok(target);
      f = e.run({ type: "event", target, value });
    }
    function click(label: string) {
      const button = flatten(f.tree).find(
        (n) =>
          n.type === "button" && JSON.stringify(n.children).includes(label),
      );
      assert.ok(button, label);
      f = e.run({ type: "event", target: button.events.onClick });
    }
    change("select", "ios");
    change("segmented-control", "30", 1);
    assert.equal(f.state.period, "30");
    assert.equal(f.state.channel, "ios");
    change("segmented-control", "sandbox");
    change("slider", 10000);
    click("试扣一轮");
    assert.equal(f.state.wallet, 229);
    assert.equal((f.state.ledger as unknown[]).length, 1);
    click("充值 500");
    assert.equal(f.state.wallet, 729);
    change("segmented-control", "audit");
    change("checkbox", true);
    change("input", "1042");
    assert.equal(f.state.search, "1042");
    const restored = engine().run({
      type: "install",
      program,
      state: f.state,
    });
    assert.deepEqual(restored.state, f.state);
    click("全部重置");
    assert.equal(f.state.wallet, 250);
  });
}
test("真实抓包的 200 条计费消息增量可还原源码、程序和常量池", async () => {
  const sse = gunzipSync(readFileSync("fixtures/billing.sse.gz"));
  let count = 0,
    code = "",
    programs = 0,
    last;
  const e = engine();
  for await (const msg of messages(new Response(new Uint8Array(sse)))) {
    count++;
    last = msg;
    const p = msg.metadata.model_dil_v2;
    if (p && code !== p.code) {
      programs++;
      code = p.code;
      e.run({ type: "install", program: p });
    }
  }
  assert.equal(count, 200);
  assert.equal(programs, 135);
  assert.equal(last?.status, "finished_successfully");
  assert.ok(last?.content.parts[0].trim() === source.trim(), "source mismatch");
  assert.ok(
    code.trim() === fixture("compiled.js.txt").trim(),
    "program mismatch",
  );
  assert.deepEqual(
    last.metadata.model_dil_v2?.constants,
    JSON.parse(fixture("constants.json")),
  );
});
