import { testNormalizer } from "./normalizer-browser";
import { renderCases } from "./replay-browser";
import { recovered } from "./recovered";
import { testDisplay } from "./display-browser";
import { testPlayground } from "./playground";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const base = process.env.UI_URL ?? "http://127.0.0.1:5173";
const target = new URL(base);
assert.ok(
  ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname),
  "Use a loopback test server.",
);
const config = await fetch(new URL("/api/config", target), {
  redirect: "error",
});
assert.ok(config.ok);
assert.equal(
  (await config.json()).model,
  null,
  "Use npm run verify to test without a live API key.",
);
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors: string[] = [];
const reports: string[] = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (!r.ok() && r.status() !== 304) errors.push(r.status() + " " + r.url());
  if (r.url().endsWith("view_state")) reports.push(r.url());
});
page.setDefaultTimeout(16000);
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const wait = async () => {
  await page.locator(".actions").last().waitFor();
  assert.equal(
    await page.locator(".error").count(),
    0,
    await page.locator("article").last().innerText(),
  );
};
const shot = async (name: string) => {
  if (name === "desktop" || name === "mobile") {
    await page.locator(".prose p").first().waitFor();
    await page.waitForFunction(() => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        ".sky canvas[aria-label]",
      );
      return canvas?.getContext("2d")?.getImageData(0, 0, 1, 1).data[3] === 255;
    });
  }
  await page.screenshot({
    path: "output/playwright/" + name + ".png",
    timeout: 20000,
  });
};
mkdirSync("output/playwright", { recursive: true });
try {
  await testDisplay(browser);
  await testNormalizer(browser, base);
  const rerun = await renderCases(browser, recovered);
  for (const [i, result] of rerun.entries()) {
    assert.ok(result.pass, result.id);
    assert.equal(result.clicked, !!recovered[i].task.button, result.id);
  }
  console.log(
    "✓ 浏览器验证 " + rerun.length + " 份真实失败样本的可见值与按钮动作",
  );
  const forbidden: string[] = [];
  page.on("worker", (worker) => forbidden.push(worker.url()));
  page.on("request", (req) => {
    if (/\.wasm|view_state/.test(req.url())) forbidden.push(req.url());
  });
  const apiRequests: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/")) apiRequests.push(req.url());
  });
  await page.goto(new URL("/examples/standard.html", base).href);
  await page.locator(".iui-chart svg.recharts-surface").first().waitFor();
  await button("查看静安店").click();
  await page.getByText("已选择第 1 家门店").waitFor();
  await button("查看统计口径").click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "订阅简报" }).click();
  await page.getByLabel("收件邮箱").fill("test@example.com");
  await page.getByRole("combobox").selectOption("daily");
  await button("保存订阅").click();
  await page.getByText("已在本地保存订阅设置").waitFor();
  await page.getByRole("tab", { name: "门店明细" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("¥12,640", { exact: true }).waitFor();
  // The revenue label is already mounted at desktop width. Wait for both
  // Recharts ResizeObservers to publish their mobile geometry.
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => {
    const charts = document.querySelectorAll(".iui-plot svg.recharts-surface");
    return (
      charts.length === 2 &&
      Array.from(charts).every((chart) => {
        const box = chart.getBoundingClientRect();
        return box.width > 0 && box.right <= innerWidth + 1;
      })
    );
  });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.setViewportSize({ width: 1440, height: 960 });
  console.log("✓ shadcn 表格、图表、弹窗、选项卡、表单及手机布局");
  await page.goto(new URL("/examples/themes.html", base).href);
  const originalSource = await page.locator("pre").textContent();
  await page.locator(".rt-Button").click();
  await page.getByText(/周一至周五分别完成/).waitFor();
  await page.getByRole("radio", { name: /默认组件/ }).click();
  await page.locator("button.action").click();
  await page.getByText(/周一至周五分别完成/).waitFor({ state: "hidden" });
  assert.equal(await page.locator("pre").textContent(), originalSource);
  console.log("✓ 宿主切换 Radix 和默认组件，共用数据和动作");
  await page.goto(new URL("/examples/display.html", base).href);
  await page.getByText("128 coffees", { exact: true }).waitFor();
  await button("Plan the next pop-up").waitFor();
  assert.deepEqual(apiRequests, []);
  await page.goto(new URL("/#summary", base).href);
  await wait();
  await page.getByRole("img", { name: "Data chart" }).waitFor();
  assert.equal(await page.getByLabel("回答模式").inputValue(), "display");
  await page.locator(".prose strong").waitFor();
  await shot("display");
  await button("分析趋势").click();
  assert.equal(
    await page.getByLabel("消息", { exact: true }).inputValue(),
    "帮我分析本周订单趋势",
  );
  let confirmation = "";
  page.once("dialog", async (d) => {
    confirmation = d.message();
    await d.dismiss();
  });
  await button("复制摘要").click();
  assert.match(confirmation, /128 单/);
  await button("查看源码").click();
  assert.ok(await button("编译结果").isDisabled());
  await button("诊断").click();
  assert.equal(
    JSON.parse(await page.getByLabel("源码编辑器").inputValue()).compiled,
    false,
  );
  await button("Prompt").click();
  await page.waitForFunction(() =>
    document
      .querySelector<HTMLTextAreaElement>(".prompt-panel textarea")
      ?.value.startsWith("# Display mode"),
  );
  await button("关闭").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await wait();
  await button("分析趋势").waitFor();
  await page.locator(".prose strong").waitFor();
  await shot("display-mobile");
  assert.ok(
    await page
      .locator("footer form")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  assert.deepEqual(forbidden, []);
  await page.setViewportSize({ width: 1440, height: 960 });
  console.log(
    "✓ 纯展示、宿主动作、诊断、移动端刷新均无 Worker、WASM 或状态上报",
  );
  await page.goto(new URL("/examples/display.html", base).href);
  await button("Plan the next pop-up").click();
  await page.waitForURL("**/examples/embed.html");
  await page.getByText("$120", { exact: true }).waitFor();
  const slider = page.getByRole("slider", { name: "Cups sold" });
  await slider.press("ArrowRight");
  await page.getByText("$150", { exact: true }).waitFor();
  await page
    .getByRole("status")
    .filter({ hasText: "Streaming" })
    .waitFor({ state: "hidden" });
  assert.equal(await slider.inputValue(), "90");
  assert.equal(await page.locator(".shell").count(), 0);
  await page.setViewportSize({ width: 900, height: 850 });
  await page.getByRole("heading", { name: "Plan a coffee pop-up" }).click();
  await shot("embed");
  await page.setViewportSize({ width: 1440, height: 960 });
  console.log("✓ Independent React embed, stream and input");
  await page.goto(base);
  await wait();
  await shot("desktop");
  await page.getByRole("slider").press("ArrowRight");
  await page.getByText("2 小时 5 分钟").waitFor();
  await page.reload();
  await page.getByText("2 小时 5 分钟").waitFor();
  await button("Play").click();
  await page.waitForFunction(
    () => Number(document.querySelector("input")?.value) > 125,
  );
  await button("Pause").click();
  await button("重置状态").click();
  await page.getByText("2 小时", { exact: true }).first().waitFor();
  console.log("✓ 星轨拖动、刷新、播放、暂停、重置");
  await testPlayground(page, shot);
  await button("交互实验室").click();
  await wait();
  await page.locator('figure img[alt="夜空"]').waitFor();
  await button("山峰").click();
  await page.locator('figure img[alt="山峰"]').waitFor();
  await button("月球").click();
  await button("Allow this search on Wikimedia").waitFor();
  if (process.env.IUI_TEST_IMAGES === "1") {
    await button("Allow this search on Wikimedia").click();
    await page.waitForFunction(
      () => {
        const img = document.querySelector<HTMLImageElement>(
          'figure img[alt="月球"]',
        );
        return img && img.naturalWidth > 0;
      },
      undefined,
      { timeout: 26000 },
    );
    console.log("✓ Wikimedia 远程图片加载完成");
  }
  await button("夜空").click();
  await button("Run script").click();
  const frame = page.frameLocator("iframe");
  await frame.getByText("点击加一").waitFor();
  await page.waitForFunction(() =>
    document
      .querySelector(".html-preview small")
      ?.textContent?.includes("Running"),
  );

  await frame.getByText("点击加一").click();
  await frame.getByText("已点击 1 次").waitFor({ timeout: 4000 });
  await shot("lab");
  await button("Intelligent UI").click();
  await page.getByText("Run HTML scripts", { exact: true }).click();
  await button("关闭").click();
  await page.getByText("HTML scripting is disabled").waitFor();
  console.log("✓ 图片占位与回填、独立 HTML VM、运行中撤销权限");
  await button("AI 产品计费控制台").click();
  await wait();
  await shot("overview");
  for (const mode of ["源码", "原编译产物"]) {
    if (mode === "原编译产物") {
      await button("回放原编译产物").click();
      await button("切换到本地编译").waitFor();
    }
    await page.getByText("🧪 计费沙盒").click();
    await page.getByText("试扣一轮", { exact: true }).click();
    await page
      .getByText(/试扣成功/)
      .first()
      .waitFor();
    await page.getByText("🔎 交易审计").click();
    await page.getByPlaceholder(/搜索事件/).fill("1042");
    await page.getByText("只看异常事件").click();
    if (mode === "源码") {
      const denied = page.waitForEvent("dialog").then(async (d) => {
        assert.match(d.message(), /clipboard/);
        await d.dismiss();
      });
      await page.getByText("复制 Trace ID", { exact: true }).click();
      await denied;
    }
    await page.getByText("全部重置", { exact: true }).click();
    await page.getByText("经营概览", { exact: true }).waitFor();
    console.log("✓ 计费面板 " + mode);
  }
  await button("流式重播").click();
  await page.getByText("30 天", { exact: true }).click();
  await wait();
  assert.equal(
    await page.getByText("30 天", { exact: true }).getAttribute("aria-pressed"),
    "true",
  );
  console.log("✓ 真实 SSE 中途切换周期，完成后仍保持 30 天");
  for (const [title, control] of [
    ["最近 8 次 5 公里跑步分析", "4"],
    ["对比两版发布通知", "原稿"],
    ["三对二交叉节奏练习", "下一拍"],
  ]) {
    await button(title).click();
    await wait();
    await button(control).click();
  }
  await button("产品发布前的检查清单").click();
  await wait();
  await page.getByRole("checkbox").first().check();
  await page.getByText("已完成 1 / 4").waitFor();
  for (const title of ["旧金山和伦敦的时差", "烘焙义卖收入计算"]) {
    await button(title).click();
    await wait();
    await page.getByRole("slider").press("ArrowRight");
  }
  await button("按份数换算贝果配方").click();
  await wait();
  await button("Increase").click();
  await page.getByText("600 克").waitFor();
  await button("查看源码").click();
  await button("诊断").click();
  assert.ok(
    JSON.parse(await page.locator(".studio textarea").inputValue()).latestUpdate
      .revision > 1,
  );
  await button("状态").click();
  assert.match(await page.locator(".studio textarea").inputValue(), /8/);
  await button("关闭").click();
  await page.getByRole("textbox", { name: "消息" }).fill("刚才的状态？");
  await button("发送").click();
  await page
    .locator("article")
    .last()
    .getByText(/"count": 8/)
    .waitFor();
  await button("源码编辑器").click();
  await page
    .locator(".studio textarea")
    .fill(
      "{@body const [n,setN]=DIL.useState(1)}<card><button onClick={()=>setN(n+1)}>递增</button><text>结果 {n}</text></card>\n" +
        "测试流式输出。".repeat(75),
    );
  await button("在新对话运行").click();
  await button("递增").click();
  assert.ok(await button("停止生成").isVisible());
  await page.getByText("结果 2").waitFor();
  await wait();
  assert.ok(await page.getByText("结果 2").isVisible());
  console.log("✓ 状态快照、追问、编辑源码、流中交互");
  await button("源码编辑器").click();
  await page
    .locator(".studio textarea")
    .fill(
      '<checkbox bind="ok">测试停止</checkbox>\n\n' + "部分输出。".repeat(220),
    );
  await button("在新对话运行").click();
  await page.getByText("测试停止", { exact: true }).waitFor();
  await button("停止生成").click();
  await wait();
  await page.getByRole("checkbox", { name: "测试停止" }).check();
  await button("查看源码").click();
  await button("状态").click();
  assert.equal(
    JSON.parse(await page.locator(".studio textarea").inputValue()).ok,
    true,
  );
  await button("关闭").click();
  console.log("✓ 停止生成后已显示的控件仍能交互");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  await page.reload();
  await wait();
  await shot("mobile");
  assert.equal(await page.locator("aside").count(), 0);
  await button("展开边栏").click();
  await button("AI 产品计费控制台").click();
  await wait();
  await shot("mobile-billing");
  assert.equal(
    await page.locator("main").evaluate((m) => m.scrollWidth - m.clientWidth),
    0,
  );
  assert.ok(reports.length > 0);
  assert.deepEqual(errors, []);
  console.log("✓ 手机布局、状态上报、无控制台错误");
} catch (e) {
  console.error(errors);
  await shot("failure").catch(() => undefined);
  throw e;
} finally {
  await browser.close();
}
