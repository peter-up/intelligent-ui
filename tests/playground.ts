import type { Page } from "playwright-core";
import assert from "node:assert/strict";
import { playgroundExamples } from "../packages/react/src/components/reference";

export async function testPlayground(
  page: Page,
  shot: (name: string) => Promise<void>,
) {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const stage = page.locator(".pg-stage");
  const editor = page.getByRole("textbox", { name: "示例源码" });
  const previewState = page.locator(".pg-state code");
  const go = async (name: string) => {
    await page
      .locator(".pg-items")
      .getByRole("button", { name, exact: true })
      .click();
    await page.getByRole("heading", { name, exact: true, level: 1 }).waitFor();
    await stage.locator(".document > *, .error").first().waitFor();
    assert.equal(
      await stage.locator(".error,[role=alert]").count(),
      0,
      name + " · " + (await stage.innerText()).slice(0, 120),
    );
  };
  await button("组件 Playground").click();
  await button("5 stars").waitFor();
  await button("Prompt").click();
  await page.getByText("当前系统模板").waitFor();
  await page.waitForFunction(() =>
    document
      .querySelector<HTMLTextAreaElement>(".prompt-panel textarea")
      ?.value.includes("rating —"),
  );
  await button("关闭").click();
  await page.mouse.move(1, 1);
  await shot("playground");
  await button("5 stars").click();
  await stage.getByText("Thank you for your feedback!").waitFor();
  assert.deepEqual(JSON.parse(await previewState.innerText()), { score: 5 });
  await editor.fill('<rating bind="stars" value={1}/>');
  await button("运行").click();
  await page.getByText('{"stars":1}', { exact: true }).waitFor();
  await button("4 stars").click();
  await page.getByText('{"stars":4}', { exact: true }).waitFor();
  await button("重置示例").click();
  await page.getByText('{"score":3}', { exact: true }).waitFor();
  const search = page.getByRole("textbox", { name: "搜索组件" });
  await search.fill("five-star");
  assert.equal(await page.locator(".pg-items button").count(), 1);
  await search.fill("");
  const examples = playgroundExamples();
  assert.equal(await page.locator(".pg-items button").count(), examples.length);
  for (const item of examples) {
    await go(item.name);
    assert.equal(await editor.inputValue(), item.example);
  }
  console.log(
    "✓ Playground 全部 " +
      examples.length +
      " 个公开组件在浏览器中运行，源码与定义一致",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("选择组件").selectOption("rating");
  await button("5 stars").waitFor();
  await shot("playground-mobile");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByLabel("选择组件").selectOption("checkbox");
  await stage.getByRole("checkbox").check();
  await stage.getByText("Done").waitFor();
  await page.getByRole("link", { name: "返回对话" }).click();
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.getByRole("slider").waitFor();
  if (!(await page.locator("aside").count())) await button("展开边栏").click();
  console.log("✓ 示例搜索、评分回调、编辑运行、重置、手机选择组件和返回对话");
}
