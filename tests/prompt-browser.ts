import { displayPresets } from "@intelligent-ui/react/protocol";
import { promptFor } from "../packages/react/src/server/prompt";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { chromium } from "playwright-core";
import express from "express";
import { createApp } from "../apps/demo/src/server/app";
import type {
  ModelRequest,
  ConversationRequest,
} from "../packages/react/src/protocol";

async function listen(server: Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return "http://127.0.0.1:" + address.port;
}

const requests: ModelRequest[] = [];
const upstream = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  requests.push(JSON.parse(body));
  const content = requests
    .at(-1)!
    .messages[0].content.startsWith("Answer in the user")
    ? '<Card><CardHeader title="周报"/><Button label="确认周报" action={["suggest","继续"]}/></Card>'
    : requests.at(-1)!.messages[0].content.startsWith("# Display mode")
      ? '<card><text>本周 128 单</text><button action="suggest" value="按天看">查看趋势</button></card>'
      : "{@body const [n,setN]=DIL.useState(3)}<button onClick={()=>setN(n+1)}>计数 {n}</button>";
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  res.end(
    "data: " +
      JSON.stringify({ choices: [{ delta: { content } }] }) +
      "\n\ndata: [DONE]\n\n",
  );
});
const url = await listen(upstream);
const app = createApp({ model: "mock-prompt", key: "secret-test-token", url });
app.use(express.static("dist"));
const server = createServer(app);
const base = await listen(server);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 860 },
  });
  page.setDefaultTimeout(7000);
  const outbound: ConversationRequest[] = [];
  page.on("request", (req) => {
    if (req.url() === base + "/api/conversation") {
      const payload = req.postDataJSON() as ConversationRequest;
      if (!payload.example && payload.source === undefined)
        outbound.push(payload);
    }
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const prompt = page.getByLabel("Prompt 原文");
  const selector = page.getByLabel("Prompt 内容");
  const send = async (q: string) => {
    await page.getByLabel("消息", { exact: true }).fill(q);
    await button("发送").click();
    await button("停止生成").waitFor({ state: "hidden" });
  };
  await page.goto(base);
  await button("查看源码").click();
  await button("Prompt").click();
  await page.getByText(/未调用模型/).waitFor();
  await page.waitForFunction(
    () =>
      !!document.querySelector<HTMLTextAreaElement>(".prompt-panel textarea")
        ?.value,
  );
  const system = await prompt.inputValue();
  assert.match(system, /rating/);
  await button("关闭").click();
  await button("新聊天").click();
  await send("做一个计数器");
  await button("计数 3").click();
  await button("计数 4").waitFor();
  await send("当前数值是多少？");
  await button("查看本轮 Prompt").last().click();
  assert.equal(await prompt.inputValue(), system);
  assert.equal(requests.length, 2);
  const original = requests[1];
  assert.equal(original.messages.length, 4);
  await page.screenshot({ path: "output/playwright/prompt.png" });
  for (const [i, m] of original.messages.entries()) {
    await selector.selectOption(String(i));
    assert.equal(await prompt.inputValue(), m.content);
  }
  const snapshots = (req: ModelRequest) =>
    JSON.parse(req.messages.at(-1)!.content).genui_state_snapshots;
  assert.deepEqual(outbound[0].genui_state_snapshots, []);
  assert.deepEqual(snapshots(requests[0]), []);
  const firstId = outbound[1].genui_state_snapshots?.[0].message_id;
  assert.ok(firstId);
  assert.deepEqual(outbound[1].genui_state_snapshots, [
    { message_id: firstId, root: { n: 4 } },
  ]);
  assert.deepEqual(snapshots(original), outbound[1].genui_state_snapshots);
  await button("关闭").click();
  await button("计数 4").click();
  await button("计数 5").waitFor();
  await page.reload();
  await button("查看本轮 Prompt").last().click();
  await selector.selectOption("json");
  const saved = await prompt.inputValue();
  assert.deepEqual(JSON.parse(saved), original);
  assert.doesNotMatch(saved, /Bearer |secret-test-token|Authorization/);
  assert.equal(requests.length, 2);
  await button("关闭").click();
  await button("计数 3").click();
  await button("计数 4").waitFor();
  await send("仅看上一条回答");
  await button("查看本轮 Prompt").last().click();
  await selector.selectOption("json");
  const third = JSON.parse(await prompt.inputValue());
  const lastId = outbound[2].genui_state_snapshots?.[0].message_id;
  assert.ok(lastId);
  assert.notEqual(lastId, firstId);
  assert.deepEqual(outbound[2].genui_state_snapshots, [
    { message_id: lastId, root: { n: 4 } },
  ]);
  assert.equal(third.messages.length, 6);
  assert.deepEqual(third, requests[2]);
  assert.deepEqual(snapshots(third), outbound[2].genui_state_snapshots);
  await selector.selectOption("5");
  await page.screenshot({ path: "output/playwright/snapshot-request.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "output/playwright/prompt-mobile.png" });
  assert.ok(
    await page
      .locator(".modal.studio")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await button("关闭").click();
  await page.getByLabel("回答模式").selectOption("display");
  await send("只展示本周数据");
  await button("查看趋势").click();
  assert.equal(
    await page.getByLabel("消息", { exact: true }).inputValue(),
    "按天看",
  );
  assert.equal(outbound[3].mode, "display");
  assert.equal(outbound[3].genui_state_snapshots, undefined);
  assert.equal(requests[3].messages.at(-1)?.content, "只展示本周数据");
  assert.doesNotMatch(
    requests[3].messages[0].content,
    /DIL[.]|genui_state_snapshots/,
  );
  await button("查看本轮 Prompt").last().click();
  await selector.selectOption("json");
  assert.deepEqual(JSON.parse(await prompt.inputValue()), requests[3]);
  await button("关闭").click();
  await page.reload();
  await button("查看趋势").waitFor();
  assert.equal(await page.getByLabel("回答模式").inputValue(), "display");
  await page.getByLabel("回答模式").selectOption("interactive");
  await send("恢复交互");
  assert.equal(outbound[4].mode, "interactive");
  assert.equal(requests[4].messages[0].content, system);
  assert.deepEqual(snapshots(requests[4]), []);
  await button("Intelligent UI").click();
  await page.getByLabel("Prompt 详略").selectOption("minimal");
  await button("关闭").click();
  await send("再做个计数器");
  assert.equal(outbound[5].verbosity, "minimal");
  const minimal = promptFor({ verbosity: "minimal" });
  assert.equal(requests[5].messages[0].content, minimal);
  await page.reload();
  const inspectTurn = (question: string) =>
    page
      .locator("article")
      .filter({ has: page.getByText(question, { exact: true }) })
      .getByRole("button", { name: "查看本轮 Prompt" })
      .click();
  await inspectTurn("再做个计数器");
  assert.equal(await prompt.inputValue(), minimal);
  await button("关闭").click();
  await inspectTurn("恢复交互");
  assert.equal(await prompt.inputValue(), system);
  await button("关闭").click();
  assert.equal(
    (
      await (
        await fetch(base + "/api/prompt?mode=display&verbosity=minimal")
      ).json()
    ).system,
    promptFor({
      mode: "display",
      verbosity: "minimal",
      displayTemplate: "compatibility",
    }),
  );
  const standard = await (
    await fetch(base + "/api/prompt?mode=display&profile=standard")
  ).json();
  assert.equal(standard.system, promptFor({ mode: "display" }));
  assert.match(standard.system, /Default to Markdown/);
  assert.equal((await fetch(base + "/api/prompt?verbosity=bad")).status, 400);
  for (const profile of ["basic", "enhanced"] as const) {
    const preset = displayPresets[profile];
    const preview = await (
      await fetch(base + "/api/prompt?mode=display&profile=" + profile)
    ).json();
    assert.equal(preview.system, promptFor(preset));
    await button("Intelligent UI").click();
    await page.getByLabel("组件目录").selectOption(profile);
    await button("关闭").click();
    assert.equal(await page.getByLabel("回答模式").inputValue(), "display");
    await send("展示周报 " + profile);
    assert.equal(outbound.at(-1)?.profile, profile);
    assert.equal(requests.at(-1)?.messages[0].content, preview.system);
    await button("确认周报").last().click();
    assert.equal(
      await page.getByLabel("消息", { exact: true }).inputValue(),
      "继续",
    );
  }
  await page.reload();
  await inspectTurn("展示周报 basic");
  assert.equal(await prompt.inputValue(), promptFor(displayPresets.basic));
  await button("关闭").click();
  await page.getByLabel("回答模式").selectOption("interactive");
  await send("恢复完整交互");
  assert.equal(outbound.at(-1)?.profile, undefined);
  assert.equal(requests.at(-1)?.messages[0].content, minimal);
  console.log("✓ Basic and Enhanced share the request and preview catalog");
  console.log("✓ 手机切换 minimal，实际请求与刷新后的历史提示均正确");
  console.log(
    "✓ Prompt 与上游请求逐条一致，历史、快照、刷新、移动端及本地模板均已核验",
  );
} finally {
  await browser.close();
  for (const s of [server, upstream]) {
    s.close();
    s.closeAllConnections();
  }
}
