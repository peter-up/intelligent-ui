import assert from "node:assert/strict";
import type { Browser } from "playwright-core";
import { build } from "esbuild";
export async function testDisplay(browser: Browser) {
  const { outputFiles } = await build({
    entryPoints: ["tests/display-harness.tsx"],
    platform: "browser",
    bundle: true,
    write: false,
    format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  try {
    await page.addScriptTag({ content: outputFiles[0].text });
    await page.getByText("fault could not be displayed").waitFor();
    const count = await page.getByText(/渲染计数/).innerText();
    assert.equal(await page.locator(".iui-loading").count(), 2);
    assert.ok(
      await page.getByRole("button", { name: "错误参数" }).isDisabled(),
    );
    await click("正常参数");
    await page.getByText("订单 7").waitFor();
    await click("续写");
    await page.getByText("已完成", { exact: true }).waitFor();
    assert.equal(await page.locator(".iui-loading").count(), 1);
    await click("加载");
    await page.getByText("延迟组件完成").waitFor();
    assert.equal(await page.getByText(/渲染计数/).innerText(), count);
    assert.equal(await page.locator(".iui-loading").count(), 0);
    await click("替换");
    await page.getByText("新回答").waitFor();
    assert.equal(await page.locator(".iui-issue").count(), 0);
    assert.deepEqual(errors, []);
    console.log("✓ 独立展示分片复用、局部错误、懒加载占位、动作校验和回答替换");
  } finally {
    await page.close();
  }
}
