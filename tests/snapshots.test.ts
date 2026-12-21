import { test } from "node:test";
import assert from "node:assert/strict";
import { latestSnapshot } from "../packages/react/src/protocol";
import { stateInjection } from "../packages/react/src/server/state-injection";
import {
  buildPrompt,
  modelMessages,
} from "../packages/react/src/server/prompt";
import { readConfig } from "../apps/demo/src/server/config";
import { prepareGeneration } from "../packages/react/src/server/model";

test("只读取最后一条消息的状态，不回溯或合并同名字段", () => {
  const ids = [{ message_id: "older" }, { message_id: "latest" }];
  const read = (id: string) => {
    assert.equal(id, "latest");
    return undefined;
  };
  assert.deepEqual(latestSnapshot([], read), []);
  assert.deepEqual(latestSnapshot(ids, read), []);
  const root = {
    count: 0,
    checked: false,
    items: [{ id: "row", state: null }],
  };
  assert.deepEqual(
    latestSnapshot(ids, () => root),
    [{ message_id: "latest", root }],
  );
  assert.deepEqual(
    latestSnapshot([{ message_id: "latest", root: {} }], () => root),
    [{ message_id: "latest", root: {} }],
  );
});

test("选择 JSON 或关闭注入不改变历史消息，不影响其他请求", () => {
  const snapshots = [{ message_id: "answer", root: { n: 7 } }];
  const question = "当前数量";
  const history = [{ role: "assistant" as const, content: "上次回答" }];
  for (const mode of ["json", "none", "json"]) {
    const config = readConfig({ IUI_STATE_INJECTION: mode });
    const { request } = prepareGeneration(
      config,
      question,
      history,
      snapshots,
      new AbortController().signal,
    );
    const [system, prior, user] = request.messages;
    assert.equal(system.content, buildPrompt(config.stateInjection));
    assert.deepEqual(prior, history[0]);
    assert.equal(user.role, "user");
    if (mode === "none") {
      assert.equal(user.content, question);
      assert.doesNotMatch(system.content, /genui_state_snapshots/);
    } else {
      assert.deepEqual(JSON.parse(user.content), {
        genui_state_snapshots: snapshots,
        question,
      });
      assert.match(system.content, /message_id/);
      assert.match(system.content, /root/);
    }
  }
  assert.throws(() => stateInjection("unknown"), /IUI_STATE_INJECTION/);
});

test("自定义注入策略可以改写用户输入格式，不改变消息角色", () => {
  const messages = modelMessages(
    "当前人数",
    [],
    [{ message_id: "m1", root: { people: 6 } }],
    {
      instructions: "用户最后一行附带状态。",
      encode: (question, snapshots) =>
        question + "\n" + JSON.stringify(snapshots[0].root),
    },
  );
  assert.match(messages[0].content, /用户最后一行附带状态/);
  assert.deepEqual(messages.at(-1), {
    role: "user",
    content: '当前人数\n{"people":6}',
  });
});
